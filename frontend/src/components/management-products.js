function uploadPhoto(path,label,previewUrl='',productPhoto=false,back) {
  const form=el('form','live-form'), file=field('file',label,'file'), input=file.querySelector('input');
  input.accept='image/png,image/jpeg';
  const preview=picture(previewUrl,'thumb'),save=el('button',primary,'Lưu ảnh');
  save.type='submit';
  const status=el('p','store-catalog-note','Chọn ảnh PNG hoặc JPEG tối đa 5 MB.');
  status.setAttribute('aria-live','polite');
  const failure=el('section','upload-failure');
  failure.hidden=true;
  const failureMessage=el('p','application-revision');
  failureMessage.setAttribute('role','alert');
  failure.append(title('Ảnh chưa được tải lên'),failureMessage,
    row(button('Chọn ảnh khác',()=>input.click(),primary),button('Quay lại sản phẩm',()=>{
      if(back)location.hash=back;
    })));
  function showFailure(message){
    status.textContent=message;
    if(productPhoto){
      failureMessage.textContent=message+' Thông tin đang nhập vẫn được giữ.';
      failure.hidden=false;
      failure.querySelector('h1').tabIndex=-1;
      window.scrollTo(0,0);
      failure.querySelector('h1').focus();
    }
  }
  let previewBlob='';
  input.onchange=()=>{
    if(previewBlob)URL.revokeObjectURL(previewBlob);
    const f=input.files[0];if(!f)return;
    if(!['image/jpeg','image/png'].includes(f.type)||f.size>5000000){
      input.value='';
      preview.hidden=!previewUrl;
      if(previewUrl) preview.src=previewUrl;
      showFailure('Ảnh không hợp lệ. Chọn ảnh PNG hoặc JPEG tối đa 5 MB.');
      return;
    }
    failure.hidden=true;
    status.textContent=f.name+' · '+Math.ceil(f.size/1024)+' KB';
    previewBlob=URL.createObjectURL(f);preview.src=previewBlob;preview.hidden=false;
    preview.onload=()=>{URL.revokeObjectURL(previewBlob);previewBlob='';};
  };
  form.append(preview,file,status,save,failure);
  form.onsubmit=async e=>{
    e.preventDefault();if(save.disabled)return;save.disabled=true;
    try{const result=await fetch('api/shop/'+path,{method:'POST',headers:{'X-UniGear-Action':'upload'},body:new FormData(form)});
      if(!result.ok)throw Error('Chưa lưu được ảnh. Vui lòng kiểm tra kích thước và định dạng.');
      tell('Đã lưu ảnh.');if(back)location.hash=back;else await render();
    }catch(ex){showFailure(ex.message);}finally{save.disabled=false;}
  };return form;
}
function productVariantImage(productName,variant,thumbnail){
  const image=variant?.imageUrl||variant?.image_url;
  if(image)return image;
  if(productName==='Chuột Uni M1'){
    const color=variant?.name.split(' / ')[0];
    const artwork=({'Đen':'mouse-detail','Trắng':'mouse-white','Đỏ':'mouse-red','Xanh':'mouse-blue'})[color];
    if(artwork)return 'assets/figma/'+artwork+'.svg';
  }
  return thumbnail;
}
// labels: the product's own option group names, e.g. ['Phiên bản','Màu sắc'] (from the API)
function productOptionPicker(variants,onSelect,labels){
  const [firstLabel,secondLabel]=labels?.length===2?labels:['Phân loại 1','Phân loại 2'];
  const parts=variants.map(variant=>({id:String(variant.variantId),options:variant.name.split(' / ')}));
  if(parts.length<2||parts.some(part=>part.options.length!==2||part.options.some(option=>!option)))return null;
  const element=el('div','product-options');
  function update(id){
    const selected=parts.find(part=>part.id===String(id));
    if(!selected)return;
    const [color,connector]=selected.options;
    element.replaceChildren();
    for(const [index,label,active] of [[0,firstLabel,color],[1,secondLabel,connector]]){
      const group=el('div','product-option-group'),choices=el('div','product-option-buttons');
      group.setAttribute('role','group');
      group.setAttribute('aria-label',label);
      group.append(el('strong','',label+': '+active),choices);
      for(const choice of new Set(parts.map(part=>part.options[index]))){
        const compatible=parts.find(part=>part.options[index]===choice&&part.options[1-index]===selected.options[1-index]);
        const option=button(choice,()=>{
          if(choice===active)return;
          onSelect(compatible.id);
          element.children[index].querySelector('[aria-pressed="true"]').focus();
        });
        option.disabled=!compatible;
        if(!compatible)option.title='Không có tổ hợp '+(index===0?choice+' / '+connector:color+' / '+choice);
        option.setAttribute('aria-pressed',String(choice===active));
        choices.append(option);
      }
      element.append(group);
    }
  }
  return {element,update};
}
function productVisibilityButton(page,product) {
  const seller=role()==='seller';
  const label=seller?'Xóa mềm sản phẩm':'Ngừng hiển thị';
  return button(label,()=>confirmRemoval(page,{
    title:seller?'Xóa mềm sản phẩm '+product.name+'?':'Vô hiệu hóa sản phẩm?',
    detail:product.name,
    warning:seller?'Sản phẩm sẽ ngừng hiển thị. Đơn hàng cũ vẫn giữ thông tin sản phẩm đã mua.':null,
    confirmLabel:seller?'Xác nhận xóa mềm':label,cancelLabel:seller?'Giữ sản phẩm':'Quay lại',
    remove:async()=>{
      await api('shop/management/products/'+product.product_id+'/visibility','PUT',{action:'hide'});
      if(seller)location.hash='#quan-ly/luu-tru';
      else if(location.hash==='#quan-ly/san-pham')await render();
      else location.hash='quan-ly/san-pham';
      tell(seller?'Đã xóa mềm sản phẩm.':'Đã vô hiệu hóa sản phẩm.');
    }
  }));
}
