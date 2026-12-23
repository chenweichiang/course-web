// 8×8 電磁鐵陣列（摩擦版＋H 橋＋高度感測），主板 ESP32，所有小板的 VCC 都接 3.3 V
//
// 手壓：壓到哪停哪；壓到底＝留在下面；再按一下、手放開＝推到最上面。
// 每顆底座有一顆 49E 感測器，隨時知道磁鐵棒停在多高。
//
// 序列埠（115200）送一個字母：
//   w  開始／停止波浪動畫（只有上、下兩種高度）
//   c  校正，第一次使用一定要做：手不要碰，程式會把 64 顆全部推上、拉下各量一次，約 3 秒。結果記在板子裡，斷電不會忘
//   p  開始／停止連續輸出，每 0.1 秒一行，用逗號隔開 65 個數字：毫秒,第 0 排第 0 欄,第 0 排第 1 欄,…,第 7 排第 7 欄
//      例：12345,10.1,10.1,0.0,6.8,…
//   s  印一次整面現在的形狀，8 行，一行一排，開頭是「第幾排:」，例：row0: 10.1 10.1 0.0 6.8 …
// 高度的單位是毫米，0＝最低、10.1＝最高；nan＝不知道（沒校正過，或感測器沒接好）。數字開頭的那幾行才是連續輸出的資料。
// 線圈正在通電的那一顆量不到，先印它要去的位置，斷電後再換成量到的。
//
// 接線：
//   線圈  每顆接一路 TB6612FNG（一片模組 2 路），能正向（往上推）或反向（往下拉）通電。
//         模組的 PWMA、PWMB 接 3.3 V；32 片的 STBY 全部接在一起，接到 ESP32 的 GPIO 4。
//   驅動  8 片 PCA9685（0x40～0x47），第幾片就管第幾排；第 c 欄用通道 2c（IN1）和 2c+1（IN2）。
//   開關  5 片 MCP23017（0x20～0x24），每顆開關接哪一腳看下面的對照表 SW_AT。
//   49E   64 顆感測器和 4 片 CD74HC4067 用另外一片降壓模組供 3.3 V（主板的 3V3 不夠），GND 要跟主板接在一起。
//         CD74HC4067 的 EN 接 GND。第 k 片管第 2k、2k+1 兩排，通道＝(排 % 2) × 8 ＋ 欄。
//         4 片的 S0～S3 各自接在一起，接 GPIO 16、17、18、19；4 片的 SIG 分別接 GPIO 34、35、32、33。
//         （建議每條 SIG 和 GND 之間再接一顆 100 kΩ 電阻：感測線鬆掉時讀到 0，程式才看得出來）
//   I²C   SDA＝GPIO 21、SCL＝GPIO 22。
// 排、欄、第幾片都從 0 開始數。
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <Adafruit_MCP23X17.h>
#include <Preferences.h>

Adafruit_PWMServoDriver drv[8] = {
  Adafruit_PWMServoDriver(0x40), Adafruit_PWMServoDriver(0x41), Adafruit_PWMServoDriver(0x42), Adafruit_PWMServoDriver(0x43),
  Adafruit_PWMServoDriver(0x44), Adafruit_PWMServoDriver(0x45), Adafruit_PWMServoDriver(0x46), Adafruit_PWMServoDriver(0x47)};
Adafruit_MCP23X17 mcp[5];

// 開關接在哪裡：SW_AT[排][欄]。百位數＝第幾片 MCP23017，後兩位＝腳的編號（0～6＝GPA0～GPA6，8～14＝GPB0～GPB6）。
// 例：213＝第 2 片（位址 0x22）的 13 號腳 GPB5。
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

const int MUX_S[4]   = {16, 17, 18, 19};    // CD74HC4067 選通道的四隻腳
const int MUX_SIG[4] = {34, 35, 32, 33};    // 4 片的 SIG

const int STBY_PIN = 4;             // LOW＝所有線圈斷電。只有要通電時才拉高
const long I2C_HZ = 100000;         // I²C 速度。64 顆用 100 kHz 就夠快，比較不怕線長和雜訊

const int N = 64;
const int UP_MS_ANIM = 60;          // 動畫往上推的時間（毫秒）：不到 30 毫秒就到頂，短一點線圈比較不熱
const int UP_MS_HAND = 400;         // 手按的那一下往上推的時間：留長一點，等手指移開
const int DOWN_MS = 80;             // 往下拉的時間
const float DOWN_DUTY = 0.9;        // 往下拉的工作週期。0.5 只剩約四分之一的電流，拉不動；1.0 落地撞得比較重
const int MAX_ACTIVE = 16;          // 同時通電最多幾顆（限制總電流，約 7.5 A）
const int DEBOUNCE_MS = 20;         // 開關讀值穩定這麼久才算數（去彈跳）
const int UP_WAIT_MS = 80;          // 手放開後等一下才往上推；這段時間又按下去，就當成還沒放開
const int SAME_PRESS_MS = 300;      // 剛壓到底、鬆手後這麼短時間內又壓下去，算同一次
const int IGNORE_MS = 400;          // 程式拉下來之後，這段時間不理開關（落地的撞擊不是手按的）

const float TOP_MM  = 10.1;         // 最高的位置（毫米）
const float DOWN_MM = 1.5;          // 低於這個高度就算「在下面」

// 磁鐵棒在 0、1、2 … 11 毫米高時，自己那顆感測器那裡的磁場有多強（毫特斯拉）。用磁場軟體 magpylib 算的，不是量的
const float FIELD[12] = {16.38, 13.38, 11.09, 9.31, 7.91, 6.78, 5.87, 5.11, 4.49, 3.96, 3.52, 3.14};
const float FIELD_TOP   = 3.48;     // 頂到擋塊時（10.1 毫米）
// 旁邊的磁鐵棒也會影響：隔 [幾排][幾欄] 的那一顆，在最低時多出多少磁場、每升高 1 毫米再加多少。一樣是算的。
// 隔 3 格以上影響很小，不算
const float NEAR_LOW[3][3]  = {{0, -0.185, -0.054}, {-0.185, -0.116, -0.041}, {-0.054, -0.041, -0.022}};
const float NEAR_STEP[3][3] = {{0, 0.0188, 0.0016}, {0.0188, 0.0063, 0.0010}, {0.0016, 0.0010, 0.0004}};

// 每一顆的狀態
bool isDown[N];                     // 程式記得的位置：true＝在最下面
bool wentDown[N];                   // 最近一次按下，是不是「從上面壓到底」的那一下
bool swRaw[N], swStable[N];         // 開關這一刻的讀值、去彈跳後的讀值
bool upWait[N];                     // 手放開了，等著往上推
bool byHand[N];                     // 這次往上推是手按的（推久一點）還是動畫
int8_t pending[N];                  // 排隊等著做的動作：+1 往上、-1 往下、0 沒有
int8_t active[N];                   // 正在通電的方向，0＝沒通電
int pulseLen[N];                    // 這次要通電多久

// 時間一律記「什麼時候開始」，再用「現在減開始」去比。
// millis() 大約 49.7 天會從 0 重新數，這樣寫，跨過去也不會算錯。
unsigned long swChanged[N], releasedAt[N], pulseStart[N], downAt[N];

bool ignoring[N];                   // 剛被程式拉下來，先不理開關

// 每一顆的高度。感測器讀值（毫伏特）＝ zeroMv ＋ gain × 磁場。這兩個數字每顆都不同，由校正算出來。
// 感測器或磁鐵裝反，gain 就是負的，不影響使用。gain 是 0＝還沒校正
float zeroMv[N], gain[N], savedZero[N];
float avgMv[N];                     // 最近幾次讀值的平均（已經扣掉鄰居的影響）
int seen[N];                        // avgMv 是幾次的平均（最多算 8 次）；0＝重新開始
float height[N];                    // 現在的高度（毫米），NAN＝不知道
bool checkMe[N];                    // 剛通電動過，等著用高度確認有沒有真的到位
float fixLimit[N];                  // 不是 0＝它剛到最低點，等著修正 zeroMv；數字是「差超過多少毫伏特就不信」
unsigned long offAt[N];             // 線圈什麼時候關掉的
unsigned long savedAt = 0, printedAt = 0;
bool streaming = false;             // 正在連續輸出
Preferences memory;                 // ESP32 裡斷電也不會忘的記憶

bool awake = false;                 // STBY 現在是不是 HIGH

bool anim = false;
unsigned long animT = 0;
int animStep = 0;
uint8_t goodPrescale = 0;           // PCA9685 設定好之後的值，用來發現晶片是不是斷過電

// ---------- 線圈 ----------

// dir：+1 往上推、-1 往下拉、0 關掉。回傳 true＝晶片真的收到了
bool coilSet(int i, int dir, float duty) {
  Adafruit_PWMServoDriver &d = drv[i / 8];
  int in1 = (i % 8) * 2, in2 = in1 + 1;
  if (dir == 0) {                               // 兩腳都全關
    bool a = d.setPWM(in1, 0, 4096) == 0;
    bool b = d.setPWM(in2, 0, 4096) == 0;
    return a && b;
  }
  int ch = dir > 0 ? in1 : in2;                 // 沒通電時兩腳本來就都是關的，只要開其中一腳
  uint16_t t = (uint16_t)(constrain(duty, 0.0, 1.0) * 4095);
  if (t >= 4095) return d.setPWM(ch, 4096, 0) == 0;          // 全開
  uint16_t on = (i * 64) % 4096;                // 每顆錯開開始時間
  return d.setPWM(ch, on, (on + t) % 4096) == 0;
}

// 叫 8 片 PCA9685 把全部通道關掉（寫進「全部通道一起關」的暫存器 0xFD），一片只要傳 3 個位元組
void allCoilsOff() {
  for (int b = 0; b < 8; b++) {
    Wire.beginTransmission(0x40 + b);
    Wire.write(0xFD);
    Wire.write(0x10);
    Wire.endTransmission();
  }
}

void request(int i, int dir) { if (active[i] == 0) pending[i] = dir; }

void offDone(int i, unsigned long now) {        // 第 i 顆的線圈剛關掉：重新量它在哪裡
  offAt[i] = now;
  checkMe[i] = true;
  seen[i] = 0;
  fixLimit[i] = isDown[i] ? 30 : 0;             // 往下拉的話應該在最低點，也能拿來修正。可能沒拉到，所以管得比較嚴
}

void servicePulses() {
  unsigned long now = millis();
  bool stuck = false;                           // 有線圈一直關不掉
  int n = 0;
  for (int i = 0; i < N; i++) if (active[i]) n++;

  for (int i = 0; i < N; i++) {
    unsigned long t = now - pulseStart[i];
    if (active[i] && t >= (unsigned long)pulseLen[i]) {
      if (coilSet(i, 0, 0)) { active[i] = 0; n--; offDone(i, now); }     // 關成功才算數；沒成功，下一圈再關一次
      else if (t >= (unsigned long)pulseLen[i] + 50) stuck = true;
    }
    if (!active[i] && pending[i] && n < MAX_ACTIVE && !stuck) {
      int dir = pending[i];
      pending[i] = 0;
      if (!coilSet(i, dir, dir > 0 ? 1.0 : DOWN_DUTY)) continue;   // 晶片沒回應：當作沒做，狀態不變
      active[i] = dir; n++;
      pulseStart[i] = now;
      pulseLen[i] = dir < 0 ? DOWN_MS : byHand[i] ? UP_MS_HAND : UP_MS_ANIM;
      isDown[i] = dir < 0;
      fixLimit[i] = 0;
      if (!isnan(height[i])) height[i] = dir < 0 ? 0 : TOP_MM;       // 先當它會到位，斷電後再量
      if (dir < 0) { wentDown[i] = false; downAt[i] = now; ignoring[i] = true; }
    }
  }

  // 有線圈該通電才把 STBY 拉高；都不用通電，或有線圈關不掉，就拉低，全部斷電
  bool want = n > 0 && !stuck;
  if (want != awake) {
    digitalWrite(STBY_PIN, want ? HIGH : LOW);
    awake = want;
    if (!want) allCoilsOff();                   // 順便再關一次：萬一剛才有哪個「關」沒送到
    if (stuck) Serial.println("PCA9685 no answer, all coils off");
  }
}

bool coilsBusy() {                  // 有沒有線圈正在通電，或排隊等著通電
  for (int i = 0; i < N; i++) if (active[i] || pending[i]) return true;
  return false;
}

// ---------- 高度 ----------

// 讀 4 片 CD74HC4067 的同一個通道，各讀 times 次取平均。一次 analogReadMilliVolts 只要不到 0.1 毫秒
void readChannel(int ch, int times, float mv[4]) {
  for (int k = 0; k < 4; k++) digitalWrite(MUX_S[k], (ch >> k) & 1);
  delayMicroseconds(10);                        // 等切換器換好
  long sum[4] = {0, 0, 0, 0};
  for (int t = 0; t < times; t++) for (int b = 0; b < 4; b++) sum[b] += analogReadMilliVolts(MUX_SIG[b]);
  for (int b = 0; b < 4; b++) mv[b] = sum[b] / (float)times;
}

int unitAt(int b, int ch) { return (b * 2 + ch / 8) * 8 + ch % 8; }     // 第 b 片的第 ch 通道是哪一顆

void readAll(float out[N], int times) {         // 64 顆全部讀一遍
  float mv[4];
  for (int ch = 0; ch < 16; ch++) {
    readChannel(ch, times, mv);
    for (int b = 0; b < 4; b++) out[unitAt(b, ch)] = mv[b];
  }
}

bool sane(float mv) { return mv > 1100 && mv < 2200; }   // 49E 用 3.3 V 時，正常只會在這個範圍

float nearField(int i) {            // 附近 24 顆磁鐵棒加起來，在第 i 顆感測器那裡造成的磁場
  float sum = 0;
  int r = i / 8, c = i % 8;
  for (int y = max(r - 2, 0); y <= min(r + 2, 7); y++) for (int x = max(c - 2, 0); x <= min(c + 2, 7); x++) {
    int j = y * 8 + x;
    float h = !isnan(height[j]) ? height[j] : isDown[j] ? 0 : TOP_MM;   // 不知道高度的，就用程式記得的上下
    if (j != i) sum += NEAR_LOW[abs(y - r)][abs(x - c)] + NEAR_STEP[abs(y - r)][abs(x - c)] * h;
  }
  return sum;
}

float toHeight(int i, float mv) {   // mv 要先扣掉鄰居的影響
  if (gain[i] == 0) return NAN;
  float field = (mv - zeroMv[i]) / gain[i];
  int k = 0;                                    // 在表裡找到磁場落在哪一格，再照比例算
  while (k < 10 && field < FIELD[k + 1]) k++;
  float h = k + (FIELD[k] - field) / (FIELD[k] - FIELD[k + 1]);
  return constrain(h, 0.0, TOP_MM);
}

// 手剛壓過、或程式剛拉過，高度一定是最低，拿來修正溫度造成的偏移。
// 差太多（超過 limit 毫伏特）當作讀錯不理它；一次最多修 10，讀錯一次也壞不了多少
void fixZero(int i, float mv, float limit) {
  float diff = mv - (zeroMv[i] + gain[i] * FIELD[0]);
  if (fabs(diff) < limit) zeroMv[i] += constrain(diff, -10.0, 10.0);
}

void useReading(int i, float mv) {  // 第 i 顆剛讀到新的值
  if (active[i] || millis() - offAt[i] < 15) return;     // 自己的線圈有電（或剛關）時，讀值不準，不用
  if (gain[i] == 0 || !sane(mv)) { height[i] = NAN; seen[i] = 0; return; }   // 沒校正過，或線鬆了：不知道
  mv -= gain[i] * nearField(i);                          // 扣掉鄰居的影響
  if (seen[i] > 0 && fabs(mv - avgMv[i]) > 8) {          // 差很多：可能動了，也可能讀錯。這次先不算，下次重新平均
    seen[i] = 0;
    return;
  }
  seen[i] = min(seen[i] + 1, 8);
  avgMv[i] += (mv - avgMv[i]) / seen[i];
  if (seen[i] >= 4 && !swRaw[i]) { fixZero(i, avgMv[i], fixLimit[i]); fixLimit[i] = 0; }

  float h = toHeight(i, avgMv[i]);
  bool still = fabs(h - height[i]) < 0.5;                // 跟上一次差不多＝停住了
  height[i] = h;
  if (!still || swRaw[i] || swStable[i]) return;         // 還在動、或手正壓著開關：先不下結論
  if (h > DOWN_MM) isDown[i] = false;                    // 有人把帽子拉上去了，或沒拉下來
  else if (checkMe[i]) isDown[i] = true;                 // 剛才沒推上去（手指擋著），它還在下面
  checkMe[i] = false;
}

void scanHeights() {                // 每圈讀一個通道（4 顆），約 3 毫秒，讀太多會拖慢開關。16 圈讀完 64 顆
  static int ch = 0;
  float mv[4];
  ch = (ch + 1) % 16;
  readChannel(ch, 8, mv);
  for (int b = 0; b < 4; b++) useReading(unitAt(b, ch), mv[b]);
}

void saveCalibration() {
  memory.putBytes("zero", zeroMv, sizeof(zeroMv));
  memory.putBytes("gain", gain, sizeof(gain));
  memcpy(savedZero, zeroMv, sizeof(zeroMv));
  savedAt = millis();
}

// 修正過的 zeroMv 偶爾才存：最快 10 分鐘一次，而且要有一顆差 3 毫伏特以上。那塊記憶能寫的次數有限
void saveSometimes() {
  if (millis() - savedAt < 600000UL || coilsBusy()) return;
  for (int i = 0; i < N; i++) if (fabs(zeroMv[i] - savedZero[i]) > 3) { saveCalibration(); return; }
}

void moveAll(int dir) {             // 64 顆全部往同一邊動，做兩次比較保險
  for (int k = 0; k < 2; k++) {
    for (int i = 0; i < N; i++) { byHand[i] = false; request(i, dir); }
    unsigned long t = millis();
    while (coilsBusy() && millis() - t < 2000) servicePulses();
    feedLoopWDT();                  // 跟看門狗說程式沒有當掉
  }
  delay(20);                        // 等線圈的電流和磁場消失
}

void calibrate() {
  static float top[N], low[N];
  Serial.println("校正中，手不要碰");
  anim = false;
  moveAll(+1); readAll(top, 64);
  float nearTop[N]; for (int i = 0; i < N; i++) nearTop[i] = nearField(i);
  moveAll(-1); readAll(low, 64);
  for (int i = 0; i < N; i++) {     // 每顆有上、下兩個讀值，就能算出 zeroMv 和 gain
    float fieldTop = FIELD_TOP + nearTop[i], fieldLow = FIELD[0] + nearField(i);
    float g = (low[i] - top[i]) / (fieldLow - fieldTop);
    if (!sane(top[i]) || !sane(low[i]) || fabs(g) < 5.8 || fabs(g) > 13.5) {
      Serial.print("校正失敗：第 "); Serial.print(i / 8); Serial.print(" 排第 "); Serial.print(i % 8); Serial.println(" 欄");
      continue;                     // 這一顆保留原來的
    }
    gain[i] = g;
    zeroMv[i] = low[i] - g * fieldLow;
  }
  moveAll(+1);
  saveCalibration();
  Serial.println("校正完成");
}

void printStream() {                // 一行 65 個數字
  if (!streaming || millis() - printedAt < 100) return;
  printedAt = millis();
  Serial.print(printedAt);
  for (int i = 0; i < N; i++) { Serial.print(','); Serial.print(height[i], 1); }
  Serial.println();
}

void printShape() {
  for (int r = 0; r < 8; r++) {
    Serial.print("row"); Serial.print(r); Serial.print(':');
    for (int c = 0; c < 8; c++) { Serial.print(' '); Serial.print(height[r * 8 + c], 1); }
    Serial.println();
  }
}

// ---------- 開關 ----------

void onPress(int i, unsigned long now) {
  upWait[i] = false;
  checkMe[i] = false;
  fixLimit[i] = 0;
  if (active[i] > 0) pulseLen[i] = 0;           // 正在往上推，手又壓到底：馬上停
  if (!isDown[i]) { isDown[i] = true; wentDown[i] = true; }          // 從上面壓到底
  else if (now - releasedAt[i] >= SAME_PRESS_MS) wentDown[i] = false; // 本來就在下面：這是新的一下
}

void onRelease(int i, unsigned long now) {
  releasedAt[i] = now;
  fixLimit[i] = 60;                             // 手剛把它壓到底，現在一定在最低點
  seen[i] = 0;
  if (isDown[i] && !wentDown[i]) upWait[i] = true;
}

void readSwitches() {
  uint16_t bits[5];
  for (int b = 0; b < 5; b++) bits[b] = mcp[b].readGPIOAB();         // 一次讀 16 腳
  unsigned long now = millis();
  for (int i = 0; i < N; i++) {
    int at = SW_AT[i / 8][i % 8];
    bool raw = !((bits[at / 100] >> (at % 100)) & 1);                // 按下＝LOW
    if (raw != swRaw[i]) { swRaw[i] = raw; swChanged[i] = now; }
    if (now - downAt[i] >= IGNORE_MS) ignoring[i] = false;
    if (now - swChanged[i] > DEBOUNCE_MS && raw != swStable[i]) {
      swStable[i] = raw;
      if (!ignoring[i]) { if (raw) onPress(i, now); else onRelease(i, now); }
    }
    if (upWait[i] && !active[i] && now - releasedAt[i] >= UP_WAIT_MS) {
      upWait[i] = false;
      byHand[i] = !anim;
      request(i, +1);
    }
  }
}

// ---------- 動畫 ----------

void animate() {                    // 波浪：每 0.25 秒往右移一欄，左半上、右半下
  if (!anim || millis() - animT < 250) return;
  animT = millis();
  animStep++;
  for (int i = 0; i < N; i++) {
    if (swRaw[i] || swStable[i]) continue;      // 手正壓著：這顆先不動，免得記錯位置
    bool wantUp = ((i % 8 - animStep) % 8 + 8) % 8 < 4;
    byHand[i] = false;
    if (wantUp && isDown[i]) request(i, +1);
    if (!wantUp && !isDown[i]) request(i, -1);
  }
}

// ---------- 照顧小板 ----------

void setupSwitchChip(int b) {       // 一片 MCP23017：0～6、8～14 當輸入並開內建上拉；7、15 設成輸出，不接線
  for (int p = 0; p < 16; p++) mcp[b].pinMode(p, p % 8 == 7 ? OUTPUT : INPUT_PULLUP);
}

// 每 50 毫秒照顧一片開關板、一片驅動板，輪流做。
// 插頭鬆一下再接回，晶片會忘記設定，在這裡補回去，不用重開機
void checkBoards() {
  static unsigned long last = 0;
  static int k = 0;
  if (millis() - last < 50) return;
  last = millis();
  k = (k + 1) % 40;                                                   // 40 是 5 和 8 的公倍數，每片都輪得到

  int m = k % 5;                                                      // 開關板：重寫輸入與上拉的設定
  Wire.beginTransmission(0x20 + m); Wire.write(0x00); Wire.write(0x7F); Wire.write(0x7F); Wire.endTransmission();   // 方向
  Wire.beginTransmission(0x20 + m); Wire.write(0x0C); Wire.write(0x7F); Wire.write(0x7F); Wire.endTransmission();   // 上拉

  for (int i = 0; i < N; i++) if (active[i]) return;                 // 有線圈通電時，不去重設驅動板
  int d = k % 8;                                                      // 驅動板：設定值不對就是斷過電，重設一次
  if (drv[d].readPrescale() != goodPrescale && drv[d].begin()) drv[d].setPWMFreq(1000);
}

// ---------- 開機 ----------

void setup() {
  pinMode(STBY_PIN, OUTPUT);
  digitalWrite(STBY_PIN, LOW);      // 先讓所有線圈斷電
  for (int k = 0; k < 4; k++) pinMode(MUX_S[k], OUTPUT);
  Serial.setTxBufferSize(1024);     // 要送的字先放這裡慢慢送，程式不用停下來等（要寫在 begin 前面）
  Serial.begin(115200);
  Wire.begin(21, 22);               // SDA、SCL
  Wire.setClock(I2C_HZ);
  for (int b = 0; b < 8; b++) {
    if (!drv[b].begin()) { Serial.print("PCA9685 not found: 0x"); Serial.println(0x40 + b, HEX); continue; }
    drv[b].setPWMFreq(1000);
    goodPrescale = drv[b].readPrescale();
  }
  for (int b = 0; b < 5; b++) {
    if (!mcp[b].begin_I2C(0x20 + b)) { Serial.print("MCP23017 not found: 0x"); Serial.println(0x20 + b, HEX); continue; }
    setupSwitchChip(b);
  }
  allCoilsOff();
  memory.begin("grid");
  memory.getBytes("zero", zeroMv, sizeof(zeroMv));
  memory.getBytes("gain", gain, sizeof(gain));
  memcpy(savedZero, zeroMv, sizeof(zeroMv));
  for (int i = 0; i < N; i++) height[i] = NAN;
  static float mv[N];
  readAll(mv, 32);
  for (int k = 0; k < 3; k++)       // 每顆的高度要扣掉鄰居的影響，鄰居的高度也要先知道：重算三次就會準
    for (int i = 0; i < N; i++) height[i] = sane(mv[i]) ? toHeight(i, mv[i] - gain[i] * nearField(i)) : NAN;
  for (int i = 0; i < N; i++) {
    if (isnan(height[i])) { isDown[i] = true; request(i, +1); }       // 不知道在哪裡：推上去一次，讓位置確定
    else isDown[i] = height[i] < DOWN_MM;                             // 知道在哪裡：不用動它
  }
  enableLoopWDT();                  // 看門狗：loop() 卡住 5 秒就自動重開，重開時線圈會斷電
}

void loop() {
  unsigned long start = millis();
  char cmd = Serial.available() ? Serial.read() : 0;
  if (cmd == 'w') anim = !anim;
  if (cmd == 'c') calibrate();
  if (cmd == 'p') streaming = !streaming;
  if (cmd == 's') printShape();
  readSwitches();
  animate();
  servicePulses();
  checkBoards();
  if (millis() - start < 8) scanHeights();      // 這一圈已經花太久（一次開很多顆線圈）就下一圈再讀
  printStream();
  saveSometimes();
}
