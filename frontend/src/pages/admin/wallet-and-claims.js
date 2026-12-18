async function adminWalletPage(page,data,query){
  const accounts=data.accounts.filter(a=>['CUSTOMER','SELLER'].includes(a.code));
  const target=accounts.find(a=>String(a.user_id)===query.get('wallet')||a.email===query.get('wallet'));
  const home=link('Về danh sách ví',adminWallet), ledger=link('Lịch sử giao dịch',adminWallet+'?ledger=1');
  if(query.has('ledger')){
    const entries=await api('shop/admin/ledger');
    managementHeading(page,'Lịch sử giao dịch ví');
    page.append(managementTable(entries.map(e=>({...e,reference:'GD-'+e.transaction_id,orderReference:e.order_id?'UG'+e.order_id:''})),[
        ['Giao dịch',e=>e.reference+(e.order_id?' • UG'+e.order_id:'')],
        ['Loại',e=>labels[e.type]||e.type],['Số tiền',e=>currency(e.amount)],
        ['Ví',e=>e.full_name+' • '+e.email],['Thời điểm',e=>date(e.created_at)]
      ],[['type','Loại'],['email','Ví']],null,true,{defaults:{q:query.get('q')||''},dateKey:'created_at',datePosition:2,placeholder:'Mã giao dịch, ví, đơn hàng'}),
      sellerActions(home));
    return;
  }
  if(query.has('result')&&target&&walletReceipt?.target===String(target.user_id)&&walletReceipt.actor===account.id){
    const result=walletReceipt;
    if(result.delta<0){
      sellerResult(page,'Đã trừ tiền','Đã trừ '+currency(-result.delta)+' khỏi ví '+target.full_name+
        '. Lý do: '+result.reason+'.',
        link('Xem giao dịch',adminWallet+'?ledger=1',primary),home);
      return;
    }
    managementHeading(page,'Đã cộng tiền vào ví',target.full_name+' • '+accountCode(target.user_id));
    page.append(managementAmounts('Chi tiết giao dịch',[
      ['Số tiền',(result.delta>0?'+':'')+currency(result.delta)],['Số dư hiện tại',currency(target.balance)]
    ],'Lý do: '+result.reason),
    sellerActions(link('Lịch sử ví',adminWallet+'?ledger=1',primary),home));
    return;
  }
  if(query.has('wallet')&&!target){
    page.append(title('Không tìm thấy ví'),home);
    return;
  }
  const orders=[...groupSellerOrders(await api('shop/orders')).values()];
  // Money of the orders the customer has not received yet; it goes to the shop when the customer confirms
  function held(owner){
    const shop=data.shops.find(s=>s.owner_id===owner.user_id);
    return orders.filter(o=>shop&&o.store_id===shop.store_id&&!['CANCELLED','DELIVERED'].includes(o.status))
      .reduce((sum,order)=>sum+order.total,0);
  }
  if(!target){
    managementHeading(page,'Quản lý ví');
    page.append(managementTable(accounts,[
        ['Chủ ví',a=>a.full_name+' • '+accountCode(a.user_id)],['Vai trò',a=>labels[a.code]],
        ['Số dư',a=>currency(a.balance)],['Đang chờ',a=>currency(held(a))],
        ['Thao tác',a=>link('Xem ví',adminWallet+'?wallet='+a.user_id,'design-action seller-table-action')]
      ],[],null,false),sellerActions(ledger));
    return;
  }
  const balance=Number(target.balance), debitMode=query.get('mode')==='debit';
  const direction=debitMode?readOnlyField('direction','Thao tác','Trừ tiền'):
    selectField('direction','Thao tác',[['credit','Cộng tiền'],['debit','Trừ tiền']]);
  const walletUrl=adminWallet+'?wallet='+encodeURIComponent(target.user_id);
  const targetShop=target.code==='SELLER'?data.shops.find(shop=>shop.owner_id===target.user_id):null;
  const targetName=targetShop?.name||target.full_name;
  const targetField=readOnlyField('target','Chủ ví',targetName);
  const amount=field('amount','Số tiền (đ)','number'), pending=held(target), reason=field('reason','Lý do');
  Object.assign(amount.querySelector('input'),{min:1,step:1,max:1000000000});
  const isDebit=()=>debitMode||direction.querySelector('select').value==='debit';
  const calculate=()=>Number(amount.querySelector('input').value)*(isDebit()?-1:1);
  const form=managementForm(debitMode?[targetField,amount,reason,direction]:[direction,amount,reason,targetField],
    debitMode?'Xác nhận trừ tiền':'Xác nhận',async values=>{
      const delta=calculate(), note=values.reason.trim();
      if(!note||!delta)throw Error('Vui lòng nhập số tiền và lý do.');
      if(balance+delta<0){
        const error=el('section');
        const previousTitle=heading.textContent, previousSubtitle=subtitle.textContent;
        heading.textContent='Không thể trừ quá số dư';
        subtitle.textContent=target.full_name;
        const alert=el('p','payment-case-notice','Bạn muốn trừ '+currency(-delta)+
          ' nhưng ví chỉ còn '+currency(balance)+'.');
        alert.setAttribute('role','alert');
        const edit=button('Sửa số tiền',()=>{
          error.remove();
          heading.textContent=previousTitle;
          subtitle.textContent=previousSubtitle;
          form.hidden=false;
          amount.querySelector('input').focus();
        },primary);
        error.append(alert,sellerActions(edit,home));
        form.hidden=true;
        page.append(error);
        edit.focus();
        return;
      }
      await api('shop/wallet','POST',{accountId:target.user_id,amount:delta,reason:note});
      walletReceipt={target:String(target.user_id),actor:account.id,delta,reason:note};
      location.hash=adminWallet+'?wallet='+target.user_id+'&result=1';
    },[home,link(debitMode?'Cộng tiền':'Trừ tiền',walletUrl+(debitMode?'':'&mode=debit'))]);
  const preview=el('div','admin-wallet-preview');
  form.querySelector('.seller-actions').before(preview);
  function refresh(){
    const delta=calculate(), debit=isDebit();
    preview.replaceChildren(managementAmounts('Xem trước',[
      ['Số dư hiện tại',currency(balance)],[debit?'Trừ':'Cộng',currency(delta)],
      ['Số dư mới',balance+delta<0?'—':currency(balance+delta)],
      ...(!debitMode?[['Đang chờ',currency(pending)]]:[])
    ]));
    if(balance+delta<0)preview.firstChild.append(el('p','rating-notice','Số tiền trừ lớn hơn số dư của ví.'));
  }
  form.addEventListener('input',refresh);
  refresh();
  managementHeading(page,(debitMode?'Trừ tiền ví của ':'Ví của ')+targetName,
    accountCode(target.user_id)+' • '+labels[target.code]+' • Số dư '+currency(balance));
  const subtitle=page.lastElementChild,heading=subtitle.previousElementSibling;
  page.append(form);
}

async function adminClaimsPage(page,query){
  const claims=await api('shop/claims'),id=query.get('claim'),home=link('Về khiếu nại',adminClaims);
  if(!id){
    managementHeading(page,'Khiếu nại');
    page.append(managementTable(query.get('status')==='pending'?claims.filter(c=>c.status==='PENDING'):claims,[
      ['Mã',c=>claimCode(c.complaint_id)+(c.order_id?' • UG'+c.order_id:'')],
      ['Khách và shop',c=>[c.customer,c.shop].filter(Boolean).join(' • ')],['Nội dung',c=>c.reason],['Trạng thái',c=>claimLabels[c.status]],
      ['Thao tác',c=>link(c.status==='PENDING'?'Xử lý':'Xem',adminClaims+'?claim='+c.complaint_id,'design-action seller-table-action')]
    ],[],null,false));
    return;
  }
  const claim=claims.find(c=>String(c.complaint_id)===id);
  if(!claim){page.append(title('Không tìm thấy khiếu nại'),home);return;}
  managementHeading(page,'Khiếu nại '+claimCode(id),[claim.customer,claim.shop,claimLabels[claim.status]].filter(Boolean).join(' • '));
  const content=card();
  content.append(el('h2','','Nội dung khách gửi'),el('p','',claim.reason),el('p','','Gửi lúc '+date(claim.created_at)));
  page.append(content);
  const links=[
    ...(claim.store_id?[link('Xem tin nhắn với shop','#quan-ly/hoi-thoai?claim='+id)]:[]),
    ...(claim.order_id?[link('Xem đơn UG'+claim.order_id,sellerOrderUrl(claim.order_id))]:[]),home];
  if(claim.status!=='PENDING'){
    const answer=card();
    answer.append(el('h2','',claimLabels[claim.status]),el('p','',claim.admin_note),el('p','','Xử lý lúc '+date(claim.resolved_at)));
    page.append(answer,sellerActions(...links));
    return;
  }
  // A complaint is answered once; the customer reads the result and the note
  page.append(managementForm([
    selectField('action','Kết quả',[['approve','Chấp nhận khiếu nại'],['reject','Từ chối khiếu nại']]),
    textField('note','Phản hồi cho khách',1000)
  ],'Gửi kết quả',async input=>{
    await api('shop/claims/'+id+'/decision','POST',{action:input.action,note:input.note.trim()});
    await render();
    tell('Đã xử lý khiếu nại.');
  },links));
}
