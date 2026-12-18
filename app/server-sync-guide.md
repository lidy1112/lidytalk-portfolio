### 증분 동기화(Incremental Sync)를 위한 서버 측 변경 가이드라인

앱의 오프라인 지원 및 데이터 사용량 최적화를 위해 클라이언트 구조를 로컬 DB(Hive) 기반의 증분 동기화 방식으로 변경했습니다. 이를 위해 서버 API에서도 다음과 같은 대응이 필요합니다.

#### 1. 공통 파라미터 추가: `updatedSince`
친구 목록(`GET /friends`) 및 대화 목록(`GET /chatrooms`) 엔드포인트에 `updatedSince` (ISO 8601 형식의 타임스탬프) 쿼리 파라미터를 추가해야 합니다.

*   **동작 방식:**
    *   파라미터가 없으면: 사용자의 전체 목록을 반환합니다.
    *   파라미터가 있으면: 해당 시간 이후에 생성(Created)되거나 수정(Updated)된 레코드만 반환합니다.

#### 2. 삭제된 데이터 처리 (Deleted Records)
클라이언트가 로컬 DB를 사용하므로, 서버에서 삭제된 데이터가 클라이언트 로컬 DB에는 남아있는 문제가 발생할 수 있습니다. 이를 해결하기 위해 다음 중 하나의 방식을 권장합니다.

*   **방법 A: Soft Delete 구현**
    *   테이블에 `deletedAt` 컬럼을 추가합니다.
    *   데이터 삭제 시 레코드를 실제로 지우지 않고 `deletedAt`에 현재 시간을 기록합니다.
    *   `updatedSince` 요청 시 `deletedAt`이 `updatedSince`보다 큰 레코드도 포함하여 반환합니다. 클라이언트는 이를 보고 로컬에서 삭제 처리합니다.
*   **방법 B: 삭제 이력 테이블 관리**
    *   `deleted_records` 테이블을 만들어 삭제된 레코드의 `type`(friend, chatroom 등), `original_id`, `deletedAt`을 기록합니다.
    *   `updatedSince` 요청 시 해당 기간 내의 삭제 이력도 함께 반환하거나, 별도의 `GET /sync/deleted` 엔드포인트를 제공합니다.

#### 3. 응답 형식 제안
단순 리스트 반환 방식에서 확장하여, 수정된 항목과 삭제된 항목을 명확히 구분하여 반환하면 더 효율적입니다.

```json
{
  "updated": [
    { "id": "uuid1", "nickname": "UpdatedName", "updatedAt": "2023-10-27T..." },
    { "id": "uuid2", "nickname": "NewFriend", "updatedAt": "2023-10-27T..." }
  ],
  "deletedIds": ["uuid3", "uuid4"],
  "serverTime": "2023-10-27T10:00:00Z"
}
```
*(현재 클라이언트 코드는 단순 리스트 응답을 순회하며 Upsert하는 방식으로 구현되어 있으므로, 위와 같은 구조로 변경 시 클라이언트 코드의 추가 수정이 필요합니다.)*

#### 4. 엔드포인트별 세부 사항

*   **GET /friends**: 친구의 프로필 정보(닉네임, 상태메시지, 이미지)가 변경된 경우에도 `updatedAt`이 갱신되어 `updatedSince` 쿼리에 걸려야 합니다.
*   **GET /chatrooms**: 새로운 메시지가 도착하여 `lastMessage`가 변경된 경우, 해당 채팅방의 `updatedAt`도 함께 갱신되어야 클라이언트가 대화 목록 상단에 최신 상태를 반영할 수 있습니다.
*   **GET /chatrooms/{id}/messages**: 이미 `since` 파라미터가 구현되어 있으나, 메시지 삭제 기능이 있다면 삭제된 메시지의 ID도 전달할 수 있어야 합니다.

이러한 구조는 서버 부하를 줄이고 앱의 반응 속도를 획기적으로 개선하는 데 도움이 됩니다.
