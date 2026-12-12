# End-to-end test for complaints + Admin reading the related chat (backend on localhost:8081, seed loaded).
# Usage: python docs/planning/api-test-complaints.py
import json, sys, uuid, urllib.request, http.cookiejar
sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8081/unigear/api/v1'
def client():
    return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(c, method, path, body=None):
    req = urllib.request.Request(B + path, method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json'})
    try:
        r = c.open(req); raw = r.read().decode(); code = r.status
    except urllib.error.HTTPError as e:
        raw = e.read().decode(); code = e.code
    return code, (json.loads(raw) if raw.strip() else None)
ok = fail = 0
def check(label, got, expect):
    global ok, fail
    good = got == expect; ok += good; fail += not good
    print(('PASS' if good else 'FAIL'), f'{label}: {got}' + ('' if good else f' (expected {expect})'))
def login(email):
    c = client(); call(c, 'POST', '/sessions', {'email': email, 'password': 'Demo123!'}); return c

anon, c1, c2, s1, admin = client(), login('customer1@unigear.test'), login('customer2@unigear.test'), login('seller1@unigear.test'), login('admin@unigear.test')

# make sure customer1 has a chat with store 1, with one message, so the Admin has something to read
room = call(c1, 'POST', '/conversations', {'storeId': 1})[1]['chatRoomId']
call(c1, 'POST', f'/conversations/{room}/messages', {'content': 'Shop giao sai màu', 'clientMessageId': str(uuid.uuid4())})
unread_before = [c['unreadCount'] for c in call(s1, 'GET', '/conversations')[1] if c['chatRoomId'] == room][0]

print('--- Khách ---')
check('chưa đăng nhập -> 401', call(anon, 'POST', '/complaints', {'reason': 'x'})[0], 401)
check('seller gửi khiếu nại -> 403', call(s1, 'POST', '/complaints', {'reason': 'x'})[0], 403)
check('nội dung rỗng -> 400', call(c1, 'POST', '/complaints', {'reason': ' '})[0], 400)
check('nội dung 1001 ký tự -> 400', call(c1, 'POST', '/complaints', {'reason': 'a' * 1001})[0], 400)
check('đơn hàng không tồn tại / của người khác -> 404', call(c1, 'POST', '/complaints', {'reason': 'x', 'orderId': 999999})[0], 404)
check('shop không tồn tại -> 404', call(c1, 'POST', '/complaints', {'reason': 'x', 'storeId': 999999})[0], 404)
code, comp = call(c1, 'POST', '/complaints', {'reason': 'Shop giao sai màu áo, nhắn mãi không trả lời', 'storeId': 1})
check('gửi khiếu nại về shop 1 -> 201 PENDING', (code, comp['status'], comp['storeName']), (201, 'PENDING', 'UniGear Mobile'))
code, general = call(c1, 'POST', '/complaints', {'reason': 'Góp ý chung: web chậm'}); check('khiếu nại chung (không shop) -> 201', code, 201)
check('customer1 thấy khiếu nại của mình', comp['complaintId'] in [x['complaintId'] for x in call(c1, 'GET', '/complaints')[1]], True)
check('customer2 không thấy khiếu nại của customer1 (list)', comp['complaintId'] in [x['complaintId'] for x in call(c2, 'GET', '/complaints')[1]], False)
check('customer2 mở khiếu nại của customer1 -> 404', call(c2, 'GET', f"/complaints/{comp['complaintId']}")[0], 404)

print('--- Admin ---')
cid = comp['complaintId']
check('customer gọi API admin -> 403', call(c1, 'GET', '/admin/complaints')[0], 403)
check('lọc PENDING', all(x['status'] == 'PENDING' for x in call(admin, 'GET', '/admin/complaints?status=PENDING')[1]), True)
check('status lạ -> 400', call(admin, 'GET', '/admin/complaints?status=ABC')[0], 400)
code, conv = call(admin, 'GET', f'/admin/complaints/{cid}/conversation')
check('admin đọc chat liên quan', (code, conv['chatRoomId'], any(m['content'] == 'Shop giao sai màu' for m in conv['messages'])), (200, room, True))
check('admin đọc không có tin nào là "mine"', any(m['mine'] for m in conv['messages']), False)
unread_after = [c['unreadCount'] for c in call(s1, 'GET', '/conversations')[1] if c['chatRoomId'] == room][0]
check('admin đọc KHÔNG đánh dấu đã đọc cho shop', unread_after, unread_before)
code, views = call(admin, 'GET', f'/admin/complaints/{cid}/conversation/views')
check('audit ghi lại lần đọc', (code, views[0]['adminName'], views[0]['chatRoomId']), (200, 'Quản trị viên', room))
check('khiếu nại chung không có chat -> 400', call(admin, 'GET', f"/admin/complaints/{general['complaintId']}/conversation")[0], 400)
check('xử lý thiếu ghi chú -> 400', call(admin, 'POST', f'/admin/complaints/{cid}/resolve', {'status': 'APPROVED', 'adminNote': ''})[0], 400)
check('status sai -> 400', call(admin, 'POST', f'/admin/complaints/{cid}/resolve', {'status': 'PENDING', 'adminNote': 'x'})[0], 400)
code, res = call(admin, 'POST', f'/admin/complaints/{cid}/resolve', {'status': 'APPROVED', 'adminNote': 'Đã nhắc shop đổi hàng'})
check('chấp nhận khiếu nại -> APPROVED', (code, res['status'], res['adminNote'], res['resolvedAt'] is not None), (200, 'APPROVED', 'Đã nhắc shop đổi hàng', True))
check('xử lý lần 2 -> 400', call(admin, 'POST', f'/admin/complaints/{cid}/resolve', {'status': 'REJECTED', 'adminNote': 'x'})[0], 400)
check('khách thấy phản hồi của admin', call(c1, 'GET', f'/complaints/{cid}')[1]['adminNote'], 'Đã nhắc shop đổi hàng')
check('không tồn tại -> 404', call(admin, 'GET', '/admin/complaints/999999/conversation')[0], 404)
print(f'\n{ok} passed, {fail} failed')
