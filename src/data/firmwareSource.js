export const UNMODIFIED_FIRMWARE = `#include <LiquidCrystal.h>
#include <Servo.h>

LiquidCrystal lcd(12, 11, 5, 4, 7, 8);

Servo gate;

const int trigPin = 9;
const int echoPin = 10;
const int greenLED = 2;
const int redLED = 3;

long duration;
int distance;

void setup()
{
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);

  pinMode(greenLED, OUTPUT);
  pinMode(redLED, OUTPUT);

  gate.attach(6);

  lcd.begin(16, 2);
  lcd.print("Smart Parking");

  Serial.begin(9600);

  gate.write(0);
}

void loop()
{
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  duration = pulseIn(echoPin, HIGH);
  distance = duration * 0.034 / 2;

  lcd.clear();

  if(distance < 15)
  {
    digitalWrite(greenLED, HIGH);
    digitalWrite(redLED, LOW);

    lcd.setCursor(0,0);
    lcd.print("Vehicle Found");
    lcd.setCursor(0,1);
    lcd.print("Gate Opening");

    gate.write(90);
    delay(3000);

    gate.write(0);
    delay(1000);
  }
  else
  {
    digitalWrite(greenLED, LOW);
    digitalWrite(redLED, HIGH);

    lcd.setCursor(0,0);
    lcd.print("No Vehicle");
    lcd.setCursor(0,1);
    lcd.print("Gate Closed");
  }

  delay(200);
}`;

export const PROPOSED_FIRMWARE = `#include <LiquidCrystal.h>
#include <Servo.h>

LiquidCrystal lcd(12, 11, 5, 4, 7, 8);
Servo gate;

const int trigPin  = 9;
const int echoPin  = 10;
const int redLED   = 2;  // Fixed: matches Tinkercad physical D2 (Red)
const int greenLED = 3;  // Fixed: matches Tinkercad physical D3 (Green)

const unsigned long POLL_INTERVAL_MS = 200;
const unsigned long HOLD_OPEN_MS     = 3000;
const unsigned long CLOSE_GUARD_MS   = 1000;
const unsigned long ECHO_TIMEOUT_US  = 30000; // ~5m max guard

enum GateState { IDLE, OPEN_HOLD, CLOSING };
GateState gateState = IDLE;

unsigned long lastPollMs = 0;
unsigned long stateStartMs = 0;
String lastLine0 = "";
String lastLine1 = "";

void updateLcd(const char* l0, const char* l1) {
  if (lastLine0 == l0 && lastLine1 == l1) return; // Flicker-free
  lcd.clear();
  lcd.setCursor(0, 0); lcd.print(l0);
  lcd.setCursor(0, 1); lcd.print(l1);
  lastLine0 = l0; lastLine1 = l1;
}

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(redLED, OUTPUT);
  pinMode(greenLED, OUTPUT);

  gate.attach(6);
  gate.write(0);

  lcd.begin(16, 2);
  lcd.print("Smart Parking");
  Serial.begin(9600);
}

void loop() {
  unsigned long now = millis();
  if (now - lastPollMs < POLL_INTERVAL_MS) return;
  lastPollMs = now;

  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long duration = pulseIn(echoPin, HIGH, ECHO_TIMEOUT_US);
  int distance = (duration == 0) ? 400 : (duration * 0.034 / 2);

  if (distance < 15) {
    digitalWrite(greenLED, HIGH);
    digitalWrite(redLED, LOW);
    gate.write(90);
    updateLcd("Vehicle Found", "Gate Opening");
    gateState = OPEN_HOLD;
    stateStartMs = now;
  } else if (gateState == OPEN_HOLD && (now - stateStartMs >= HOLD_OPEN_MS)) {
    gate.write(0);
    gateState = CLOSING;
    stateStartMs = now;
  } else if (gateState == CLOSING && (now - stateStartMs >= CLOSE_GUARD_MS)) {
    digitalWrite(greenLED, LOW);
    digitalWrite(redLED, HIGH);
    updateLcd("No Vehicle", "Gate Closed");
    gateState = IDLE;
  }
}`;
