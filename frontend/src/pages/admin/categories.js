async function categorySettings(page,query){
  const cats=await api('shop/admin/categories'), id=query.get('category');
  const selected=cats.find(c=>String(c.category_id)===id);
  const home='#quan-ly/danh-muc', back=link('Về danh sách',home);
  if(id&&!selected){page.append(title('Không tìm thấy danh mục'),back);return;}
  if(!selected&&!query.has('new')){
    managementHeading(page,'Quản lý danh mục');
    page.append(managementTable(cats,[
      ['Danh mục',c=>c.name],['Trạng thái',c=>c.active?'Hoạt động':'Đã vô hiệu hóa'],
      ['Thao tác',c=>link('Sửa',home+'?category='+c.category_id,'design-action seller-table-action')]
    ],[],null,false),sellerActions(link('Thêm danh mục',home+'?new=1',primary)));
    return;
  }
  managementHeading(page,'Thêm / sửa danh mục');
  page.append(el('p','rating-notice','Vô hiệu hóa danh mục giữ nguyên lịch sử sản phẩm và đơn hàng.'));
  const path='shop/admin/categories'+(selected?'/'+selected.category_id:'');
  const controls=[back],fields=[field('name','Tên','text',selected?.name||'')];
  if(selected){
    fields.push(readOnlyField('status','Trạng thái',selected.active?'Hoạt động':'Đã vô hiệu hóa'));
    const status=selected.active?'Vô hiệu hóa':'Kích hoạt';
    const update=async action=>{await api(path+'/status','PUT',{action});location.hash=home;};
    controls.unshift(button(status,()=>selected.active?confirmRemoval(page,{
      title:'Vô hiệu hóa danh mục?',detail:selected.name,confirmLabel:status,cancelLabel:'Quay lại',
      remove:()=>update('disable')
    }):update('enable')));
  }
  page.append(managementForm(fields,'Lưu danh mục',async input=>{
    await api(path,selected?'PUT':'POST',{name:input.name});
    location.hash=home;
    tell('Đã lưu danh mục.');
  },controls));
}
