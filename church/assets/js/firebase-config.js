/* Firebase 웹 앱 설정 — 작업공간의 다른 앱(교회 인명부·gd27·성경 읽기)과 같은 기존 프로젝트(gd27-checkin, 목사님 구글 계정 · 무료 Spark)를
   쓰되 데이터는 churchSite* 컬렉션에만 저장합니다. 다른 앱의 자료는 건드리지 않습니다.
   아래 값은 웹에 공개되는 식별자이며, 실제 접근 통제는 Firestore·Storage 보안 규칙이 담당합니다. */
window.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCajDdfxobtdGQUJDuqMWBQhnorlJe1D_U',
  authDomain: 'gd27-checkin.firebaseapp.com',
  projectId: 'gd27-checkin',
  storageBucket: 'gd27-checkin.firebasestorage.app',
  messagingSenderId: '333945778892',
  appId: '1:333945778892:web:7ee328abac7284e403c869'
};
