#include <LiquidCrystal.h>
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
}
