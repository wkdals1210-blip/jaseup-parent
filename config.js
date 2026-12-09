/*
 * 학부모 앱 설정 — 이 파일만 고치면 됩니다. (README의 'Firebase 설정' 순서대로 값 넣기)
 * 여기 값은 모두 공개되어도 괜찮은 값입니다. (Firebase 웹 설정은 원래 공개용, 비밀키는 Apps Script에만 넣음)
 * 주의: 서비스 계정 JSON(private_key가 들어 있는 파일)은 절대 여기에 넣지 마세요.
 */
self.JASEUP_CONFIG = {
  // 앱 이름 (홈 화면 이름은 manifest.webmanifest에서 따로 바꿈)
  appName: '서일고 자습알리미',

  // Apps Script '학부모용' 배포 주소 (액세스 = 누구나). https://script.google.com/macros/s/..../exec
  apiUrl: 'https://script.google.com/macros/s/AKfycbwn-d81VD1I4WJOgdzSYIZ71xzBCK0rhvrds_GWPLgBDStFZGVTxgBibRqUMBYJGLva6g/exec',

  // Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 푸시 인증서 > 키 쌍 (공개 키, 길이 약 88자)
  vapidKey: 'BKZgloNm1MBav_DtL3vpIdyyPR2pXRQ01K77zgCmhucZZzd4bR00zi3_fWwR_RAQy1mZDOTfJRyFQU7UwLd-2Ok',

  // Firebase 콘솔 > 프로젝트 설정 > 일반 > 내 앱(웹) > SDK 설정 및 구성 > 'Config'에 나오는 값 그대로
  firebase: {
    apiKey: 'AIzaSyDoT6khgCHjjW0IZzhfZVQi1TQhwsb48gU',
    authDomain: 'jaseup-alimi.firebaseapp.com',
    projectId: 'jaseup-alimi',
    storageBucket: 'jaseup-alimi.firebasestorage.app',
    messagingSenderId: '950740963971',
    appId: '1:950740963971:web:136ba65de6c0626d2201b6'
  }
};
