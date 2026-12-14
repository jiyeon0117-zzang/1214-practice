# Firebase 설정 안내 (친구 대결용)

친구 대결은 두 학생의 기기를 **Firebase 실시간 데이터베이스**(Google의 무료 서비스)로 연결합니다.
선생님이 아래 순서대로 **한 번만** 설정하면 됩니다. 컴퓨터 대결은 이 설정 없이도 할 수 있습니다.

> 가입, 약관 동의, 결제 정보 같은 단계는 선생님이 직접 하셔야 합니다. 무료 요금제(Spark)로 충분하며, 결제 수단을 등록할 필요는 없습니다.

---

## 1. Firebase 프로젝트 만들기

1. <https://console.firebase.google.com> 에 Google 계정으로 로그인합니다.
2. **[프로젝트 만들기]** (또는 [Firebase 프로젝트 시작하기])를 누릅니다.
3. 프로젝트 이름을 넣습니다. 예: `factoring-duel`
4. Google 애널리틱스는 **사용 안 함**으로 두고 프로젝트를 만듭니다.

## 2. Realtime Database 만들기

1. 왼쪽 메뉴에서 **빌드 → Realtime Database**를 누릅니다.
2. **[데이터베이스 만들기]**를 누릅니다.
3. 위치는 **싱가포르(asia-southeast1)**를 고릅니다. (한국에서 가장 가까움)
4. 보안 규칙은 **[잠금 모드로 시작]**을 고르고 [사용 설정]을 누릅니다.

## 3. 보안 규칙 붙여 넣기

1. Realtime Database 화면 위쪽의 **[규칙]** 탭을 누릅니다.
2. 들어 있는 내용을 모두 지우고 아래를 그대로 붙여 넣은 뒤 **[게시]**를 누릅니다.

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "rooms": {
      "$code": {
        ".read": true,
        ".write": true,
        ".validate": "$code.matches(/^[0-9]{4}$/) && newData.hasChildren(['createdAt', 'round', 'order', 'players'])",
        "createdAt": { ".validate": "newData.isNumber()" },
        "round":     { ".validate": "newData.isNumber() && newData.val() < 1000" },
        "startAt":   { ".validate": "newData.isNumber()" },
        "order":     { "$i": { ".validate": "$i.matches(/^[0-9]{1,2}$/) && newData.isNumber()" } },
        "players": {
          "$role": {
            ".validate": "$role === 'p1' || $role === 'p2'",
            "animal": { ".validate": "newData.isString() && newData.val().length <= 8" },
            "online": { ".validate": "newData.isBoolean()" },
            "$other": { ".validate": false }
          }
        },
        "results": {
          "$q": {
            ".validate": "$q.matches(/^[0-9]{1,2}$/) && newData.hasChildren(['by', 'at'])",
            "by": { ".validate": "newData.val() === 'p1' || newData.val() === 'p2' || newData.val() === 'timeout'" },
            "at": { ".validate": "newData.isNumber()" },
            "$other": { ".validate": false }
          }
        },
        "rematch":  { "$role": { ".validate": "($role === 'p1' || $role === 'p2') && newData.isBoolean()" } },
        "resetFor": { "$r": { ".validate": "newData.isBoolean()" } },
        "$other": { ".validate": false }
      }
    }
  }
}
```

- 뜻: 게임의 방(`rooms/4자리번호`)만 읽고 쓸 수 있고, 그 밖의 곳은 아무도 읽거나 쓸 수 없습니다. 방에는 게임에 필요한 칸(문제 순서, 누가 먼저 맞혔는지 등)만, 정해진 모양으로만 쓸 수 있어서 큰 데이터를 써 넣어 무료 용량을 채우는 장난을 막습니다.
- 방에는 동물 이모지, 문제 순서, 누가 먼저 맞혔는지만 저장됩니다. 학생 이름 같은 개인정보는 저장하지 않습니다.
- **한계:** 로그인 없이 쓰는 게임이라, 개발자 도구를 다룰 줄 아는 학생은 방 번호만 알면 그 방의 기록(누가 먼저 맞혔는지 등)을 바꾸거나 방을 지울 수 있습니다. 성적에 반영하지 않는 연습용 게임으로 써 주세요.
- 규칙을 붙여 넣은 뒤 **[게시]**를 누르고, 친구 대결을 한 번 해 보아 방이 잘 만들어지는지 확인해 주세요(규칙에 오타가 있으면 "방을 만들지 못했어요"가 나옵니다).

## 4. 웹 앱 추가하고 설정값 복사하기

1. 왼쪽 위 **⚙️(프로젝트 설정)** → **[일반]** 탭으로 갑니다.
2. 아래쪽 "내 앱"에서 **`</>`(웹)** 아이콘을 누릅니다.
3. 앱 닉네임을 넣고(예: `factoring-duel-web`) **[앱 등록]**을 누릅니다. Firebase 호스팅은 체크하지 않습니다.
4. 화면에 나오는 `const firebaseConfig = { ... };` 안의 내용을 복사합니다.

## 5. `firebase-config.js`에 붙여 넣기

`firebase-config.js` 파일을 메모장 등으로 열고, 맨 아래 줄을 다음처럼 바꿉니다.

```js
window.FIREBASE_CONFIG = {
  apiKey: "복사한 값",
  authDomain: "복사한 값",
  databaseURL: "복사한 값",   // https://....asia-southeast1.firebasedatabase.app 모양
  projectId: "복사한 값",
  storageBucket: "복사한 값",
  messagingSenderId: "복사한 값",
  appId: "복사한 값"
};
```

- `databaseURL`이 없으면 2단계에서 만든 Realtime Database 화면 위쪽에 보이는 주소(`https://...firebasedatabase.app`)를 넣어 주세요.
- 이 값들은 공개되어도 괜찮은 값입니다(접근은 3단계의 보안 규칙이 막습니다).

## 6. 올리고 시험하기

1. GitHub Pages에 올립니다(파일을 바꿨으면 다시 올리기).
2. **기기 두 대**(또는 브라우저 창 두 개)로 게임 주소를 엽니다.
3. 한쪽에서 [친구와 대결] → 동물 → **[방 만들기]**, 다른 쪽에서 **[방 들어가기]** → 4자리 번호.
4. 3초 뒤 같은 문제가 양쪽에 나오면 성공입니다.
5. **수업 전에 교실 와이파이에서 꼭 한 번 시험해 주세요.** 학교 방화벽이 Firebase를 막으면 친구 대결이 연결되지 않습니다(이때도 컴퓨터 대결은 됩니다).

## 문제가 생기면

| 증상 | 확인할 것 |
|---|---|
| "선생님이 아직 Firebase 설정을 하지 않았어요" | `firebase-config.js`에 값을 붙여 넣었는지, 올린 파일이 바뀐 파일인지 |
| "친구 대결은 인터넷 연결이 필요해요" | 인터넷 연결. 파일을 더블클릭으로 열었다면 인터넷이 되는지 |
| 방 만들기가 안 됨 | 3단계 규칙을 [게시]했는지, `databaseURL`이 맞는지 |
| 무료 사용량 | 동시 접속 100명, 저장 1GB까지 무료. 한 학교 수업에는 충분합니다. |
