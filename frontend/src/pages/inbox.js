'use strict';

// Customer-shop chat. While the page is open it asks the API every 5 seconds for new messages and unread counts.
async function inbox(page,id,recipient,shopName) {
  const seller=role()==='seller';
  let rooms=await api('shop/rooms');
  const active=id?rooms.find(room=>String(room.chat_room_id)===id):shopName?rooms.find(room=>room.name===shopName):recipient?rooms.find(room=>room.full_name===recipient):rooms[0];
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
  search.value=active?'':recipient||'';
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
      const summary=el('span','inbox-room-summary'), opened=room.chat_room_id===active?.chat_room_id;
      summary.append(el('strong','',roomName(room)));
      if(room.last_content)summary.append(el('small','inbox-preview',room.last_content));
      item.replaceChildren(avatar(room),summary);
      if(room.last_sent_at)item.append(el('time','inbox-time',messageTime(room.last_sent_at)));
      if(room.unread&&!opened){
        const unread=el('span','inbox-unread',String(room.unread));
        unread.setAttribute('aria-label',room.unread+' tin chưa đọc');
        item.append(unread);
      }
      if(opened)item.setAttribute('aria-current','page');
      list.append(item);
    }
    if(!list.childElementCount)list.append(el('p','','Không có cuộc trò chuyện phù hợp.'));
  }
  search.addEventListener('input',drawRooms);
  drawRooms();

  const history=el('div','inbox-messages');
  history.setAttribute('aria-label','Lịch sử tin nhắn');
  let lastId=0, previousDay;
  function show(messages){
    for(const msg of messages){
      if(msg.message_id<=lastId)continue;          // two answers can bring the same message
      lastId=msg.message_id;
      history.querySelector('.inbox-empty')?.remove();
      const day=new Date(msg.sent_at).toLocaleDateString('vi-VN');
      if(day!==previousDay){history.append(el('p','inbox-day',day));previousDay=day;}
      const own=msg.sender_side===(seller?'STORE':'CUSTOMER');
      const message=el('div',own?'inbox-message own':'inbox-message');
      message.append(el('p','',msg.content),el('small','',messageTime(msg.sent_at)+(own?' · Đã gửi':'')));
      history.append(message);
      requestAnimationFrame(()=>{history.scrollTop=history.scrollHeight;});
    }
  }
  const loadNew=async()=>{if(active)show(await api.quiet('shop/rooms/'+active.chat_room_id+'?after='+lastId));};
  const timer=setInterval(async()=>{
    if(!cols.isConnected){clearInterval(timer);return;}      // the user left this page
    if(document.hidden)return;
    try{
      await loadNew();
      const latest=await api.quiet('shop/rooms');
      if(JSON.stringify(latest)!==JSON.stringify(rooms)){rooms=latest;drawRooms();}
    }catch{}                                                 // offline for a moment: the next round tries again
  },5000);

  if(!active){
    conversation.append(el('p','inbox-empty',(id||shopName)?'Không tìm thấy cuộc trò chuyện.':recipient?'Khách này chưa nhắn tin cho shop. Cuộc trò chuyện do khách bắt đầu.':'Chưa có cuộc trò chuyện.'));
    return;
  }
  const chatHeader=el('div','inbox-heading');
  const identity=el('div','inbox-identity');
  identity.append(avatar(active),el('h2','',roomName(active)));
  chatHeader.append(identity,
    link(seller?'Đơn hàng của shop':'Đơn hàng của tôi',seller?'#quan-ly/don-hang':'#don-hang','design-action'));
  history.append(el('p','inbox-empty','Chưa có tin nhắn.'));
  show(await api('shop/rooms/'+active.chat_room_id));
  const content=field('content','Tin nhắn');
  const input=content.querySelector('input');
  content.classList.add('inbox-content-field');
  content.firstChild.remove();
  input.setAttribute('aria-label','Tin nhắn');
  input.maxLength=2000;
  input.autocomplete='off';
  input.placeholder='Nhập tin nhắn…';
  const form=submitForm([content],'Gửi',async data=>{
    const message=data.content.trim();
    if(!message)return;
    await api('shop/rooms/'+active.chat_room_id,'POST',{content:message});
    input.value='';
    await loadNew();
    input.focus();
  });
  form.classList.add('inbox-composer');
  const hint=el('small','inbox-composer-hint','Chỉ tin nhắn chữ • Tối đa 2.000 ký tự');
  input.setAttribute('aria-describedby','inbox-composer-hint');
  hint.id='inbox-composer-hint';
  form.append(hint);
  conversation.append(chatHeader,history,form);
}
