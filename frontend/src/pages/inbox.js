'use strict';

async function inbox(page,id,recipient,shopName) {
  const rooms=await api('shop/rooms'), seller=role()==='seller';
  const active=id?rooms.find(room=>String(room.chat_room_id)===id):shopName?rooms.find(room=>room.name===shopName):recipient?rooms.find(room=>room.email===recipient||room.full_name===recipient):rooms[0];
  const roomName=room=>seller?room.full_name:room.name;
  const avatar=room=>{
    const name=roomName(room);
    const initials=(name.match(/(?:^|\s)\p{L}|(?<=\p{Ll})\p{Lu}/gu)||[]).slice(0,2).join('').replace(/\s/g,'').toUpperCase();
    const icon=el('span','inbox-avatar',initials||name.slice(0,2).toUpperCase());
    icon.dataset.accent=Number(room.chat_room_id)%2?'warm':'cool';
    icon.setAttribute('aria-hidden','true');
    return icon;
  };
  page.classList.add('inbox-page');
  const cols=el('div','inbox-layout'),sidebar=el('aside','inbox-sidebar'),list=el('nav','inbox-rooms');
  const conversation=el('section','conversation');
  const search=el('input','inbox-search');
  search.type='search';
  search.value=recipient||'';
  search.placeholder='Tìm cuộc trò chuyện';
  search.setAttribute('aria-label',search.placeholder);
  sidebar.append(el('h2','','Cuộc trò chuyện'),search,list);
  cols.append(sidebar,conversation);
  page.append(title('Tin nhắn'),el('p','store-catalog-note',seller?'Trao đổi và hỗ trợ khách hàng của shop.':'Trao đổi với các cửa hàng bạn quan tâm.'),cols);
  function drawRooms(){
    const term=search.value.trim().toLocaleLowerCase('vi');
    list.replaceChildren();
    for(const room of rooms.filter(room=>roomName(room).toLocaleLowerCase('vi').includes(term))){
      const item=link(roomName(room),'#tin-nhan/'+room.chat_room_id,'inbox-room');
      const summary=el('span','inbox-room-summary');
      summary.append(el('strong','',roomName(room)));
      if(room.last_content)summary.append(el('small','inbox-preview',room.last_content));
      item.replaceChildren(avatar(room),summary);
      if(room.last_sent_at)item.append(el('time','inbox-time',messageTime(room.last_sent_at)));
      if(room===active)item.setAttribute('aria-current','page');
      list.append(item);
    }
    if(!list.childElementCount)list.append(el('p','','Không có cuộc trò chuyện phù hợp.'));
  }
  search.addEventListener('input',drawRooms);
  drawRooms();
  if(!active){
    conversation.append(el('p','inbox-empty',(id||shopName)?'Không tìm thấy cuộc trò chuyện.':recipient?'Chọn cuộc trò chuyện với khách trong danh sách.':'Chưa có cuộc trò chuyện.'));
    return;
  }
  const chatHeader=el('div','inbox-heading');
  const identity=el('div','inbox-identity');
  identity.append(avatar(active),el('h2','',roomName(active)));
  chatHeader.append(identity,
    link(seller?'Đơn hàng của shop':'Đơn hàng của tôi',seller?'#quan-ly/don-hang':'#don-hang','design-action'));
  const history=el('div','inbox-messages');
  history.setAttribute('aria-label','Lịch sử tin nhắn');
  const messages=await api('shop/rooms/'+active.chat_room_id);
  let previousDay;
  for(const msg of messages){
    const day=new Date(msg.sent_at).toLocaleDateString('vi-VN');
    if(day!==previousDay){history.append(el('p','inbox-day',day));previousDay=day;}
    const own=msg.sender_side===(seller?'STORE':'CUSTOMER');
    const message=el('div',own?'inbox-message own':'inbox-message');
    message.append(el('p','',msg.content),el('small','',messageTime(msg.sent_at)+(own?' · Đã gửi':'')));
    history.append(message);
  }
  if(!messages.length)history.append(el('p','inbox-empty','Chưa có tin nhắn.'));
  const content=field('content','Tin nhắn');
  const input=content.querySelector('input');
  content.classList.add('inbox-content-field');
  content.firstChild.remove();
  input.setAttribute('aria-label','Tin nhắn');
  input.maxLength=2000;
  input.placeholder='Nhập tin nhắn…';
  const form=submitForm([content],'Gửi',async data=>{
    const message=data.content.trim();
    if(!message)return;
    await api('shop/rooms/'+active.chat_room_id,'POST',{content:message});
    await render();
    tell('Đã gửi tin nhắn.');
  });
  form.classList.add('inbox-composer');
  const send=form.querySelector('button[type=submit]');
  send.disabled=true;
  input.addEventListener('input',()=>{send.disabled=!input.value.trim();});
  const hint=el('small','inbox-composer-hint','Chỉ tin nhắn chữ • Tối đa 2.000 ký tự');
  input.setAttribute('aria-describedby','inbox-composer-hint');
  hint.id='inbox-composer-hint';
  form.append(hint);
  conversation.append(chatHeader,history,form);
  requestAnimationFrame(()=>{history.scrollTop=history.scrollHeight;});
}
