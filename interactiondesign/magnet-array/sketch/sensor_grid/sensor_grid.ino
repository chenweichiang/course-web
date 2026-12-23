// 8×8 電磁鐵陣列（感測器版，用 ESP32）
// 每顆：MOSFET 驅動線圈＋開關＋DRV5055A2 霍爾感測器（3.3 V 供電、印字面朝下，
// 輸出落在 ESP32 類比輸入準確的 150～2450 mV 內）。
// 4 片 PCA9685（0x40～0x43）驅動、5 片 MCP23017（0x20～0x24）讀開關、
// 4 顆 CD74HC4067 十六選一多工器把 64 個感測器分四組接到 ESP32 的 4 支類比腳。
// 手壓：壓下放開就停在那個高度；壓到底＝在下面；再按一下放開＝升回原來的高度。
// 程式動畫：序列埠送 w，64 顆照正弦波上下（任意高度）。
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <Adafruit_MCP23X17.h>

Adafruit_PWMServoDriver pwm[4] = {Adafruit_PWMServoDriver(0x40), Adafruit_PWMServoDriver(0x41), Adafruit_PWMServoDriver(0x42), Adafruit_PWMServoDriver(0x43)};
Adafruit_MCP23X17 mcp[5];

// 開關接在哪裡：SW_AT[排][欄]。百位數＝第幾片 MCP23017，後兩位＝腳的編號（0～6＝GPA0～GPA6，8～14＝GPB0～GPB6）。
// 7 號（GPA7）和 15 號（GPB7）只能當輸出，不能接開關，所以每排最右邊那顆改接到第 4 片。
const int SW_AT[8][8] = {
  {  0,   1,   2,   3,   4,   5,   6, 400},
  {  8,   9,  10,  11,  12,  13,  14, 401},
  {100, 101, 102, 103, 104, 105, 106, 402},
  {108, 109, 110, 111, 112, 113, 114, 403},
  {200, 201, 202, 203, 204, 205, 206, 404},
  {208, 209, 210, 211, 212, 213, 214, 405},
  {300, 301, 302, 303, 304, 305, 306, 406},
  {308, 309, 310, 311, 312, 313, 314, 408}};

const int ADC_PIN[4] = {36, 39, 34, 35};        // 第 m 顆多工器的輸出（ADC1 的腳）
const int SEL_PIN[4] = {25, 26, 27, 13};        // 四顆多工器的 S0～S3 共用這四支腳
const int OE_PIN = 4;                           // 四片 PCA9685 的 OE 都接這裡：HIGH＝所有線圈關掉，不必靠 I²C
const int N = 64, CAL_N = 12;

// 校正表（線圈關、0～11 mm 的讀值）：模型估的 ESP32 起始值，每顆都要實測
int calAdc[CAL_N] = {3359, 3057, 2844, 2689, 2573, 2484, 2415, 2360, 2316, 2280, 2251, 2226};
float COIL_ADC = 41.3;            // 線圈全開時線圈磁場讓讀值多出的量
float dutyFF[CAL_N] = {0.127, 0.127, 0.128, 0.129, 0.132, 0.135, 0.141, 0.149, 0.161, 0.180, 0.213, 0.276};
float KP = 0.020, KI = 0.080, KD = 0.0003;   // 64 顆一輪約 10 毫秒，比一顆的版本慢，KD 要小，太大會抖
const float H_MAX = 10.5;

enum Mode : uint8_t { DOWN, HOVER, FOLLOW };
Mode mode[N]; float target[N], lastTarget[N], hFilt[N], hPrev[N], integ[N], duty[N], stillRef[N];
int calOffset[N]; uint8_t stillCount[N];
unsigned long lowSince[N], stillT[N], swChanged[N];
bool swRaw[N], swStable[N], wentDown[N];
bool arrived[N];                  // 升到目標附近了沒；還在升的時候不判斷「被手壓住」
bool anim = false;

uint16_t onReg[N], offReg[N];
void setCoil(int i, float d) {    // 先記下來，等 sendCoils() 一片一次送出去，比一路一路寫快一倍
  duty[i] = constrain(d, 0.0, 1.0);
  uint16_t t = (uint16_t)(duty[i] * 4095), on = (i * 64) % 4096;
  if (t == 0) { onReg[i] = 0; offReg[i] = 4096; } else if (t >= 4095) { onReg[i] = 4096; offReg[i] = 0; } else { onReg[i] = on; offReg[i] = (on + t) % 4096; }
}
int sendFail = 0;                 // 連續幾輪有晶片沒回應
void sendCoils() {                // 每片一次寫 64 個位元組（從暫存器 0x06 開始）；每一輪都重送，漏一次下一輪就補上
  bool ok = true;
  for (int b = 0; b < 4; b++) {
    Wire.beginTransmission(0x40 + b); Wire.write(0x06);
    for (int i = b * 16; i < b * 16 + 16; i++) { Wire.write(onReg[i] & 255); Wire.write(onReg[i] >> 8); Wire.write(offReg[i] & 255); Wire.write(offReg[i] >> 8); }
    if (Wire.endTransmission() != 0) ok = false;
  }
  sendFail = ok ? 0 : sendFail + 1;
  digitalWrite(OE_PIN, sendFail < 3 ? LOW : HIGH);   // 連續 3 輪有晶片沒回應：全部斷電，接回來自動恢復
}
float ffAt(float x) { x = constrain(x, 0, CAL_N - 1); int k = (int)x; if (k >= CAL_N - 1) return dutyFF[CAL_N - 1]; return dutyFF[k] + (dutyFF[k + 1] - dutyFF[k]) * (x - k); }
float heightOf(int i, float a) {
  a -= calOffset[i] + COIL_ADC * duty[i];
  if (a >= calAdc[0]) return 0;
  for (int k = 0; k < CAL_N - 1; k++) if (a <= calAdc[k] && a >= calAdc[k + 1]) return k + (calAdc[k] - a) / float(calAdc[k] - calAdc[k + 1]);
  return CAL_N - 1;
}
void readAll(int raw[N]) {        // 16 個選擇狀態 × 4 支類比腳＝64 個讀值
  for (int c = 0; c < 16; c++) {
    for (int b = 0; b < 4; b++) digitalWrite(SEL_PIN[b], (c >> b) & 1);
    delayMicroseconds(5);
    for (int m = 0; m < 4; m++) raw[m * 16 + c] = 4095 - analogRead(ADC_PIN[m]);  // 感測器印字面朝下裝，讀值反過來
  }
}
void onPress(int i) { if (mode[i] != DOWN) { mode[i] = DOWN; setCoil(i, 0); wentDown[i] = true; } }
void onRelease(int i) {
  if (wentDown[i]) { wentDown[i] = false; return; }
  if (mode[i] == DOWN) { target[i] = lastTarget[i]; arrived[i] = false; mode[i] = HOVER; }
}

void setup() {
  pinMode(OE_PIN, OUTPUT); digitalWrite(OE_PIN, HIGH);   // 先讓所有線圈斷電
  Serial.begin(115200);
  for (int b = 0; b < 4; b++) pinMode(SEL_PIN[b], OUTPUT);
  Wire.begin(21, 22); Wire.setClock(400000);
  for (int b = 0; b < 4; b++) { pwm[b].begin(); pwm[b].setPWMFreq(1000); }
  for (int b = 0; b < 5; b++) { mcp[b].begin_I2C(0x20 + b); for (int p = 0; p < 16; p++) mcp[b].pinMode(p, p % 8 == 7 ? OUTPUT : INPUT_PULLUP); }
  for (int i = 0; i < N; i++) { setCoil(i, 0); mode[i] = DOWN; target[i] = lastTarget[i] = 8.0; }
  sendCoils();
  delay(500);                     // 線圈全關，沒有摩擦的磁鐵棒都會落到底
  int raw[N]; long sum[N] = {0};
  for (int k = 0; k < 32; k++) { readAll(raw); for (int i = 0; i < N; i++) sum[i] += raw[i]; }
  for (int i = 0; i < N; i++) calOffset[i] = sum[i] / 32 - calAdc[0];   // 開機自動歸零：讀 32 次平均，只讀一次會把雜訊當成零點
}

void loop() {
  static unsigned long last = 0, loops = 0, report = 0;
  unsigned long now = millis();
  if (Serial.available() && Serial.read() == 'w') { anim = !anim; for (int i = 0; i < N; i++) { arrived[i] = false; if (anim) mode[i] = HOVER; } }

  uint16_t bits[5];               // 開關
  for (int b = 0; b < 5; b++) bits[b] = mcp[b].readGPIOAB();
  for (int i = 0; i < N; i++) {
    int at = SW_AT[i / 8][i % 8]; bool r = !((bits[at / 100] >> (at % 100)) & 1);
    if (r != swRaw[i]) { swRaw[i] = r; swChanged[i] = now; }
    if (now - swChanged[i] > 20 && r != swStable[i]) { swStable[i] = r; if (r) onPress(i); else onRelease(i); }
  }

  int raw[N]; readAll(raw);
  float dt = max((now - last) / 1000.0, 0.001); last = now;
  for (int i = 0; i < N; i++) {
    float h = heightOf(i, raw[i]);
    hFilt[i] += 0.3 * (h - hFilt[i]);
    if (mode[i] == DOWN) { if (duty[i] > 0) setCoil(i, 0); hPrev[i] = hFilt[i]; continue; }
    if (anim) target[i] = 5.0 + 4.0 * sin(now / 4000.0 * 2 * PI - (i % 8) * 0.8);   // 4 秒一個來回；2 秒的話最多會落後 3 毫米多
    if (mode[i] == HOVER) {
      if (fabs(hFilt[i] - target[i]) < 0.8) arrived[i] = true;
      if (!anim && arrived[i] && hFilt[i] < target[i] - 1.5) { if (!lowSince[i]) lowSince[i] = now; } else lowSince[i] = 0;
      if (lowSince[i] && now - lowSince[i] > 150) { mode[i] = FOLLOW; stillT[i] = now; stillCount[i] = 0; stillRef[i] = hFilt[i]; lowSince[i] = 0; }
    } else {
      target[i] = hFilt[i];       // integ 不歸零：它記住「這顆實際要多出多少力」，放手才撐得住
      if (now - stillT[i] >= 100) { stillT[i] = now; stillCount[i] = (fabs(hFilt[i] - stillRef[i]) < 0.3) ? stillCount[i] + 1 : 0; stillRef[i] = hFilt[i]; }
      if (stillCount[i] >= 3) { target[i] = min(hFilt[i], H_MAX); lastTarget[i] = target[i]; mode[i] = HOVER; }
    }
    float e = target[i] - hFilt[i];
    integ[i] = constrain(integ[i] + e * dt, -2.0f, 2.0f);
    float dh = (hFilt[i] - hPrev[i]) / dt; hPrev[i] = hFilt[i];
    setCoil(i, ffAt(target[i]) + KP * e + KI * integ[i] - KD * dh);
  }

  sendCoils();
  loops++;                        // 每秒印一次迴圈頻率：控制要穩，這個數字要夠高
  if (now - report >= 1000) { Serial.print("loop Hz: "); Serial.println(loops); loops = 0; report = now; }
}
