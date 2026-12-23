// 一顆電磁鐵（感測器版，進階款）
// 開關正下方放一顆線性霍爾感測器 DRV5055A2，程式隨時知道磁鐵棒的高度，
// 用回授控制把它撐在目標高度。手壓下去再放開，目標高度就改成放開的位置。
// 壓到底碰到開關＝在下面（線圈關掉）；再按一下、手放開後升回上次的高度。
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

Adafruit_PWMServoDriver pwm;
const int COIL    = 0;            // 擴充板第 0 路
const int SW_PIN  = 2;            // 開關接 D2、GND
const int HALL    = A0;           // 霍爾感測器輸出

// ---- 校正表：線圈關掉時，磁鐵棒在 0～11 mm 高度的感測器讀值 ----
// 預設值是用模型算的（Uno、5 V、感測器面到磁鐵棒底面 7 mm），一定要照「校正」步驟自己量過再填。
const int CAL_N = 12;
int calAdc[CAL_N] = {872, 789, 730, 688, 656, 632, 613, 597, 585, 575, 567, 561};
// 線圈全開時，線圈自己的磁場讓讀值多出多少（拿掉磁鐵棒、全開時量）
float COIL_ADC = 11.4;
// 各高度撐住磁鐵棒大約要的工作週期（模型算的起始值，移動部分 5 g）
float dutyFF[CAL_N] = {0.127, 0.127, 0.128, 0.129, 0.132, 0.135, 0.141, 0.149, 0.161, 0.180, 0.213, 0.276};

// ---- 控制參數（要實際調） ----
float KP = 0.020;                 // 每差 1 mm 加多少工作週期
float KI = 0.040;
float KD = 0.0012;
const float H_MAX = 10.5;         // 目標高度上限（mm）

enum Mode { DOWN, HOVER, FOLLOW };
Mode mode = DOWN;
float target = 8.0, lastTarget = 8.0;
float h = 0, hFilt = 0, hPrev = 0, integ = 0, duty = 0, stillRef = 0;
int stillCount = 0;
bool arrived = false;              // 升到目標附近了沒；還在升的時候不判斷「被手壓住」
unsigned long lowSince = 0, stillSince = 0, lastTick = 0;
bool wentDownThisPress = false, rawLast = false, stable = false;
unsigned long changedAt = 0;

void setCoil(float d) { duty = constrain(d, 0.0, 1.0); pwm.setPin(COIL, (uint16_t)(duty * 4095)); }

float ffAt(float x) {             // 查表（線性內插）
  x = constrain(x, 0, CAL_N - 1); int i = (int)x; if (i >= CAL_N - 1) return dutyFF[CAL_N - 1];
  return dutyFF[i] + (dutyFF[i + 1] - dutyFF[i]) * (x - i);
}

float heightFromAdc(float a) {    // 讀值→高度（mm），讀值隨高度變小
  a -= COIL_ADC * duty;           // 扣掉線圈自己的磁場
  if (a >= calAdc[0]) return 0;
  for (int i = 0; i < CAL_N - 1; i++)
    if (a <= calAdc[i] && a >= calAdc[i + 1]) return i + (calAdc[i] - a) / float(calAdc[i] - calAdc[i + 1]);
  return CAL_N - 1;
}

void onPress() {
  if (mode != DOWN) { mode = DOWN; setCoil(0); wentDownThisPress = true; }
}
void onRelease() {
  if (wentDownThisPress) { wentDownThisPress = false; return; }
  if (mode == DOWN) { delay(50); target = lastTarget; arrived = false; mode = HOVER; }
}

void setup() {
  Serial.begin(115200);
  pinMode(SW_PIN, INPUT_PULLUP);
  if (!pwm.begin()) { while (true) delay(100); }
  pwm.setPWMFreq(1000);
  Wire.setClock(400000);          // I²C 用 400 kHz，迴圈比較快
  setCoil(0);
}

void measureCoil() {              // 序列埠送 c：還沒放磁鐵棒時，量線圈全開讓讀值多出多少
  long base = 0, on = 0;
  setCoil(0); delay(200);   for (int k = 0; k < 200; k++) base += analogRead(HALL);
  setCoil(1.0); delay(200); for (int k = 0; k < 200; k++) on += analogRead(HALL);
  setCoil(0);
  Serial.print("COIL_ADC = "); Serial.println((on - base) / 200.0, 1);
}

void loop() {
  if (Serial.available() && Serial.read() == 'c' && mode == DOWN) measureCoil();
  // 開關（去彈跳）
  bool raw = (digitalRead(SW_PIN) == LOW);
  if (raw != rawLast) { rawLast = raw; changedAt = millis(); }
  if (millis() - changedAt > 20 && raw != stable) { stable = raw; if (stable) onPress(); else onRelease(); }

  unsigned long now = millis();
  if (now - lastTick < 2) return;                 // 每 2 毫秒控制一次
  float dt = (now - lastTick) / 1000.0; lastTick = now;

  int a = 0; for (int k = 0; k < 4; k++) a += analogRead(HALL);   // 讀四次平均，壓掉 PWM 的漣波
  h = heightFromAdc(a / 4.0);
  hFilt += 0.3 * (h - hFilt);

  static unsigned long lastPrint = 0;   // 序列埠監控：原始讀值、高度、目標、工作週期（校正時看第一欄）
  if (now - lastPrint > 100) {
    lastPrint = now;
    Serial.print(a / 4); Serial.print('\t'); Serial.print(hFilt, 2); Serial.print('\t');
    Serial.print(target, 2); Serial.print('\t'); Serial.println(duty, 3);
  }

  if (mode == DOWN) { setCoil(0); hPrev = hFilt; return; }

  if (mode == HOVER) {
    if (fabs(hFilt - target) < 0.8) arrived = true;
    if (arrived && hFilt < target - 1.5) { if (!lowSince) lowSince = now; } else lowSince = 0;
    if (lowSince && now - lowSince > 150) { mode = FOLLOW; stillSince = now; stillCount = 0; stillRef = hFilt; lowSince = 0; }  // 被手壓住了
  } else {                                        // FOLLOW：目標跟著手走，手放開就停在那裡
    target = hFilt;                             // integ 不歸零：它記住「這顆實際要多出多少力」，放手才撐得住
    if (now - stillSince >= 100) {                // 每 0.1 秒比一次：0.3 秒內移動不到 0.3 mm 就算手放開了
      stillSince = now;
      stillCount = (fabs(hFilt - stillRef) < 0.3) ? stillCount + 1 : 0;
      stillRef = hFilt;
    }
    if (stillCount >= 3) { target = min(hFilt, H_MAX); lastTarget = target; stillCount = 0; mode = HOVER; }
  }

  float e = target - hFilt;
  integ = constrain(integ + e * dt, -2.0, 2.0);
  float dh = (hFilt - hPrev) / dt; hPrev = hFilt;
  setCoil(ffAt(target) + KP * e + KI * integ - KD * dh);
}
