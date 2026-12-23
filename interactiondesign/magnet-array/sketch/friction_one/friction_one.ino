// 一顆電磁鐵（摩擦版，基本款），加一顆 49E 感測器，隨時知道磁鐵棒停在多高
//
// 按壓帽壓到哪就停在哪（靠摩擦停住，線圈平常不通電）。
// 壓到底碰到開關＝在下面；再按一下、手放開的瞬間，線圈通電一下把磁鐵棒推回最上面。
//
// 接線（主板 ESP32）：
//   擴充板 PCA9685：SDA 接 21、SCL 接 22、VCC 接 3V3、OE 接 4
//   開關：一腳接 27、另一腳接 GND
//   49E：VCC 接 3V3、GND 接 GND、輸出接 34
//        （建議 34 和 GND 之間再接一顆 100 kΩ 電阻：感測線鬆掉時讀到 0，程式才看得出來）
//
// 序列埠（115200）送一個字母：
//   c  校正，第一次使用一定要做：先放手讓程式推到頂，看到提示再把帽子壓到底。結果會記在板子裡，斷電不會忘
//   p  開始／停止連續輸出，每 0.1 秒一行「毫秒,高度」，例：12345,6.8
//   s  印一次現在的高度，例：高度 6.8
// 高度的單位是毫米，0＝最低、10.1＝最高；nan＝不知道（沒校正過，或感測器沒接好）。數字開頭的那幾行才是資料。
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <Preferences.h>

Adafruit_PWMServoDriver pwm;      // 擴充板，預設位址 0x40
Preferences memory;               // ESP32 裡斷電也不會忘的記憶
const int COIL      = 0;          // 擴充板第 0 路
const int SW_PIN    = 27;         // 開關
const int OE_PIN    = 4;          // 擴充板的 OE：HIGH＝所有輸出關掉，不必靠 I²C，線鬆了也關得掉
const int SENSE_PIN = 34;         // 49E 的輸出

const float UP_DUTY = 1.0;        // 推上去時的工作週期（頂到擋塊太用力就調低）
const int   UP_MS   = 400;        // 推上去通電多久（毫秒）。磁鐵棒約 20 毫秒就到頂，留長一點是等手移開
const int   REPRESS_MS = 300;     // 剛壓到底、放鬆後這麼短時間內又壓下去，當成同一次
const float TOP_MM  = 10.1;       // 最高的位置
const float DOWN_MM = 1.5;        // 低於這個高度就算「在下面」

// 磁鐵棒在 0、1、2 … 11 毫米高時，感測器那裡的磁場有多強（毫特斯拉）。用磁場軟體算的，不是量的
const float FIELD[12] = {16.38, 13.38, 11.09, 9.31, 7.91, 6.78, 5.87, 5.11, 4.49, 3.96, 3.52, 3.14};
const float FIELD_TOP   = 3.48;   // 頂到擋塊時（10.1 毫米）
const float FIELD_PRESS = 17.28;  // 手壓到底、開關導通時（比 0 再低 0.25 毫米）

bool isDown = false;              // 程式記得的狀態
bool wentDownThisPress = false;   // 這一次按下是不是「壓到底」那一下
bool rawLast = false, stable = false;
bool justPushed = false;          // 剛推過，等著用高度確認有沒有真的上去
bool calibrating = false;         // 校正到一半，等人壓到底
bool streaming = false;           // 正在連續輸出
unsigned long changedAt = 0, releasedAt = 0, offSentAt = 0, sensedAt = 0, printedAt = 0, savedAt = 0;

// 感測器讀值（毫伏特）＝ zeroMv ＋ gain × 磁場。這兩個數字每顆都不同，由校正算出來。
// 感測器或磁鐵裝反，gain 就是負的，不影響使用。gain 是 0＝還沒校正
float zeroMv = 0, gain = 0, savedZero = 0;
float height = NAN;               // 現在的高度
float topMv = 0;                  // 校正時，在最上面讀到的值

// ---------- 高度 ----------

float readMv() {                  // 讀 32 次取平均，約 3 毫秒
  long sum = 0;
  for (int k = 0; k < 32; k++) sum += analogReadMilliVolts(SENSE_PIN);
  return sum / 32.0;
}

bool sane(float mv) { return mv > 1100 && mv < 2200; }   // 49E 用 3.3 V 時，正常只會在這個範圍

float readHeight() {
  float mv = readMv();
  if (gain == 0 || !sane(mv)) return NAN;
  float field = (mv - zeroMv) / gain;
  int k = 0;                                 // 在表裡找到磁場落在哪一格，再照比例算
  while (k < 10 && field < FIELD[k + 1]) k++;
  float h = k + (FIELD[k] - field) / (FIELD[k] - FIELD[k + 1]);
  return constrain(h, 0.0, TOP_MM);
}

void saveCalibration() {
  memory.putFloat("zero", zeroMv);
  memory.putFloat("gain", gain);
  savedZero = zeroMv;
  savedAt = millis();
}

void finishCalibration() {        // 人把帽子壓到底了：有上、下兩個讀值，就能算出 zeroMv 和 gain
  float mv = readMv();
  if (digitalRead(SW_PIN) == HIGH) return;   // 太快放開，等下一次再壓
  calibrating = false;
  float g = (mv - topMv) / (FIELD_PRESS - FIELD_TOP);
  if (!sane(mv) || !sane(topMv) || fabs(g) < 5.8 || fabs(g) > 13.5) {
    Serial.println("校正失敗：檢查感測器接線，手不要碰帽子，再送一次 c");
    return;
  }
  gain = g;
  zeroMv = mv - gain * FIELD_PRESS;
  saveCalibration();
  Serial.println("校正完成");
}

// 每次壓到底，高度一定是最低，拿來修正溫度造成的偏移。
// 差太多（60 毫伏特）當作讀錯不理它；一次最多修 10，讀錯一次也壞不了多少
void fixZero() {
  float mv = readMv();
  if (gain == 0 || !sane(mv) || digitalRead(SW_PIN) == HIGH) return;
  float diff = mv - (zeroMv + gain * FIELD_PRESS);
  if (fabs(diff) < 60) zeroMv += constrain(diff, -10.0, 10.0);
}

void watchHeight() {              // 每 0.02 秒看一次高度
  float h = readHeight();
  bool still = fabs(h - height) < 0.5;       // 跟上一次差不多＝停住了
  height = h;
  if (!still || stable || rawLast) return;   // 還在動、或手正壓著開關：先不下結論
  if (h > DOWN_MM) isDown = false;           // 有人把帽子拉上去了
  else if (justPushed) isDown = true;        // 剛才沒推上去（手指擋著），它還在下面
  justPushed = false;
}

// ---------- 線圈 ----------

void setCoil(float duty) {
  duty = constrain(duty, 0.0, 1.0);
  pwm.setPin(COIL, (uint16_t)(duty * 4095));   // 0＝全關、4095＝全開
}

void pushUp() {
  setCoil(UP_DUTY);
  digitalWrite(OE_PIN, LOW);      // 要通電才打開輸出
  delay(UP_MS);
  digitalWrite(OE_PIN, HIGH);     // 先用 OE 關掉，I²C 斷線也有效
  setCoil(0);                     // 推上去之後就關掉，靠摩擦停住
  delay(15);                      // 等線圈的電流和磁場消失，再讀高度才準
  isDown = false;
  justPushed = true;
}

// ---------- 開關 ----------

void onPress() {                  // 開關剛被按下
  if (calibrating) finishCalibration(); else fixZero();
  justPushed = false;
  if (!isDown) {                  // 磁鐵棒原本在上面或中間，被手壓到底
    isDown = true;
    wentDownThisPress = true;
  } else if (millis() - releasedAt < REPRESS_MS) {
    wentDownThisPress = true;     // 壓到底時手鬆了一下又壓回去，不算第二下
  }
}

void onRelease() {                // 開關剛被放開（手指離開）
  releasedAt = millis();
  if (wentDownThisPress) {        // 壓到底的那一下放開：什麼都不做
    wentDownThisPress = false;
  } else if (isDown) {            // 在下面時又按了一下：手放開後推上去
    delay(50);
    pushUp();
  }
}

// ---------- 主程式 ----------

void setup() {
  pinMode(SW_PIN, INPUT_PULLUP);  // 平常讀到 HIGH，按下讀到 LOW
  pinMode(OE_PIN, OUTPUT); digitalWrite(OE_PIN, HIGH);
  Serial.begin(115200);
  if (!pwm.begin()) { Serial.println("PCA9685 not found"); while (true) delay(100); }   // 找不到擴充板就停在這裡
  pwm.setPWMFreq(1000);
  setCoil(0);
  memory.begin("rod");
  zeroMv = savedZero = memory.getFloat("zero", 0);
  gain = memory.getFloat("gain", 0);
  height = readHeight();
  if (isnan(height)) pushUp();    // 不知道在哪裡：推上去一次，讓狀態確定
  else isDown = height < DOWN_MM; // 知道在哪裡：不用動它
}

void loop() {
  bool raw = (digitalRead(SW_PIN) == LOW);
  if (raw != rawLast) { rawLast = raw; changedAt = millis(); }
  if (millis() - changedAt > 20 && raw != stable) {   // 穩定 20 毫秒才算數（去彈跳）
    stable = raw;
    if (stable) onPress(); else onRelease();
  }
  if (millis() - offSentAt > 100) {   // 每 0.1 秒再送一次「關」：萬一上次訊號沒送到，線圈也不會一直通電
    setCoil(0);
    offSentAt = millis();
  }
  if (millis() - sensedAt > 20) { sensedAt = millis(); watchHeight(); }

  char cmd = Serial.available() ? Serial.read() : 0;
  if (cmd == 'c') {
    pushUp();
    topMv = readMv();
    calibrating = true;
    Serial.println("校正：請把帽子壓到底，停一下再放開");
  }
  if (cmd == 'p') streaming = !streaming;
  if (cmd == 's') { Serial.print("高度 "); Serial.println(height, 1); }
  if (streaming && millis() - printedAt >= 100) {
    printedAt = millis();
    Serial.print(printedAt); Serial.print(','); Serial.println(height, 1);
  }
  // 修正過的 zeroMv 偶爾才存：最快 10 分鐘一次，而且要差 3 毫伏特以上。那塊記憶能寫的次數有限
  if (fabs(zeroMv - savedZero) > 3 && millis() - savedAt > 600000UL) saveCalibration();
}
