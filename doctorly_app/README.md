# Doctorly Flutter app

## Chay tren Android emulator

1. Khoi dong backend tai `Admin/backend` (`npm install`, sau do `npm run dev`).
2. Tu thu muc `doctorly_app`, chay:

   ```powershell
   flutter pub get
   flutter run
   ```

`ApiConfig` mac dinh dung `http://10.0.2.2:3000/api` cho Android emulator.
Backend can lang nghe tren cong `3000`.

## Chay tren dien thoai that

May tinh va dien thoai can cung mang LAN. Lay IP LAN cua may tinh, dam bao
firewall cho phep ket noi toi cong `3000`, roi chay tu thu muc `doctorly_app`:

```powershell
flutter run --dart-define=API_BASE_URL=http://192.168.1.100:3000/api
```

Thay `192.168.1.100` bang IP LAN thuc te. Base URL duoc cau hinh tai
`lib/core/api_config.dart`; co the override qua `API_BASE_URL` ma khong can sua
code. HTTP cleartext duoc bat trong Android manifest cho moi truong phat trien.

## Kiem tra

```powershell
flutter analyze
flutter test
```
