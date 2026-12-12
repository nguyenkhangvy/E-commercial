# End-to-end test for Customer <-> Shop chat (backend on localhost:8081, seed loaded).
# Usage: python docs/planning/api-test-chat.py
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
def msg(text, cid=None):
    return {'content': text, 'clientMessageId': cid or str(uuid.uuid4())}

anon, c1, c2 = client(), login('customer1@unigear.test'), login('customer2@unigear.test')
s1 = login('seller1@unigear.test')            # owner of store 1 (UniGear Mobile)
s2 = login('seller2@unigear.test')            # owner of store 2
admin = login('admin@unigear.test')

check('chưa đăng nhập -> 401', call(anon, 'GET', '/conversations')[0], 401)
check('admin không chat -> 403', call(admin, 'GET', '/conversations')[0], 403)
check('seller không tự mở hội thoại -> 403', call(s1, 'POST', '/conversations', {'storeId': 2})[0], 403)
pending = call(admin, 'GET', '/admin/stores?status=PENDING')[1] or []
if pending:
    check('shop PENDING -> 404', call(c1, 'POST', '/conversations', {'storeId': pending[0]['storeId']})[0], 404)
else:
    print('SKIP shop PENDING -> 404 (no PENDING shop left; reset seed to run it)')
code, room = call(c1, 'POST', '/conversations', {'storeId': 1}); check('customer1 mở chat với shop 1', code, 200)
rid = room['chatRoomId']
check('mở lại -> cùng 1 hội thoại', call(c1, 'POST', '/conversations', {'storeId': 1})[1]['chatRoomId'], rid)

call(s1, 'GET', f'/conversations/{rid}/messages')        # seller reads everything -> unread starts at 0
before = (call(c1, 'GET', f'/conversations/{rid}/messages')[1] or [{'messageId': 0}])[-1]['messageId']
cid = str(uuid.uuid4())
code, m1 = call(c1, 'POST', f'/conversations/{rid}/messages', msg('Shop ơi iPhone 17 còn hàng không?', cid)); check('gửi tin -> 201', code, 201)
code, again = call(c1, 'POST', f'/conversations/{rid}/messages', msg('Shop ơi iPhone 17 còn hàng không?', cid))
check('gửi lại cùng clientMessageId -> 200, không tạo tin mới', (code, again['messageId']), (200, m1['messageId']))
check('tin rỗng -> 400', call(c1, 'POST', f'/conversations/{rid}/messages', msg('   '))[0], 400)
check('tin 2001 ký tự -> 400', call(c1, 'POST', f'/conversations/{rid}/messages', msg('a' * 2001))[0], 400)
check('tin 2000 ký tự -> 201', call(c1, 'POST', f'/conversations/{rid}/messages', msg('b' * 2000))[0], 201)
xss = '<script>alert(1)</script>'
call(c1, 'POST', f'/conversations/{rid}/messages', msg(xss))

check('customer2 đọc chat của customer1 -> 404', call(c2, 'GET', f'/conversations/{rid}/messages')[0], 404)
check('customer2 gửi vào chat của customer1 -> 404', call(c2, 'POST', f'/conversations/{rid}/messages', msg('hack'))[0], 404)
check('seller2 (shop khác) đọc -> 404', call(s2, 'GET', f'/conversations/{rid}/messages')[0], 404)

code, lst = call(s1, 'GET', '/conversations')
mine = [c for c in lst if c['chatRoomId'] == rid][0]
check('seller1 thấy hội thoại, tên khách, 3 tin chưa đọc', (code, mine['partnerName'], mine['unreadCount']), (200, 'Nguyễn Văn An', 3))
code, hist = call(s1, 'GET', f'/conversations/{rid}/messages?afterId={before}')
check('seller1 đọc lịch sử (cũ -> mới), không bị trùng', [m['content'][:10] for m in hist][:1] + [len(hist)], ['Shop ơi iP', 3])
check('nội dung HTML được lưu nguyên dạng chữ', hist[-1]['content'], xss)
check('sau khi đọc: unread = 0', [c['unreadCount'] for c in call(s1, 'GET', '/conversations')[1] if c['chatRoomId'] == rid], [0])
code, rep = call(s1, 'POST', f'/conversations/{rid}/messages', msg('Dạ còn hàng ạ')); check('seller trả lời -> 201, phía STORE', (code, rep['senderSide']), (201, 'STORE'))
code, new = call(c1, 'GET', f"/conversations/{rid}/messages?afterId={hist[-1]['messageId']}")
check('customer poll afterId -> chỉ nhận tin mới', [(m['content'], m['mine']) for m in new], [('Dạ còn hàng ạ', False)])
check('customer1 thấy preview tin cuối', [c['lastMessage'] for c in call(c1, 'GET', '/conversations')[1] if c['chatRoomId'] == rid], ['Dạ còn hàng ạ'])
code, page = call(c1, 'GET', f"/conversations/{rid}/messages?beforeId={rep['messageId']}&limit=2")
check('phân trang beforeId + limit=2', len(page), 2)
# Lost response: the server saved the message but the browser never got the reply.
# Polling shows it, then the user presses Retry with the SAME clientMessageId -> still one message.
lost = str(uuid.uuid4())
last = call(c1, 'GET', f'/conversations/{rid}/messages')[1][-1]['messageId']
call(c1, 'POST', f'/conversations/{rid}/messages', msg('Tin bị mất phản hồi', lost))          # response "lost"
polled = call(c1, 'GET', f'/conversations/{rid}/messages?afterId={last}')[1]
check('poll thấy tin trước khi bấm Thử lại', [m['content'] for m in polled], ['Tin bị mất phản hồi'])
code, retry = call(c1, 'POST', f'/conversations/{rid}/messages', msg('Tin bị mất phản hồi', lost))
check('Thử lại cùng clientMessageId -> 200, cùng messageId', (code, retry['messageId']), (200, polled[0]['messageId']))
check('poll tiếp: không có tin trùng', call(c1, 'GET', f"/conversations/{rid}/messages?afterId={polled[0]['messageId']}")[1], [])
check('cả lịch sử chỉ có 1 bản', sum(1 for m in call(c1, 'GET', f'/conversations/{rid}/messages?limit=100')[1] if m['clientMessageId'] == lost), 1)
print(f'\n{ok} passed, {fail} failed')
