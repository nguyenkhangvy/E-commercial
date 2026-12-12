function salesActivity(dates, formatMoney, endDate = new Date(), sellerChart = false) {
  const card = designElement('section', 'design-surface');
  card.append(designElement('h2', '', sellerChart?'Giá trị giao dịch theo ngày':'Giá trị thanh toán theo ngày'));
  if(sellerChart)card.classList.add('seller-activity');
  const range = document.createElement('select');
  range.setAttribute('aria-label','Khoảng thời gian thống kê');
  for (const days of [7,14,30]) range.add(new Option(days + ' ngày gần nhất', String(days)));
  const graph = designElement('div','activity-graph');
  const output = designElement('p');
  output.setAttribute('aria-live','polite');
  function draw() {
    const days = Number(range.value);
    const values = Array.from({length:days},(_,i)=>{
      const date = new Date(endDate);
      date.setDate(date.getDate() - days + i + 1);
      const day = date.toLocaleDateString('vi-VN');
      return {day,count:dates.get(day)||0,weekday:['CN','T2','T3','T4','T5','T6','T7'][date.getDay()]};
    });
    const max = Math.max(1,...values.map(v=>v.count));
    graph.replaceChildren(...values.map(({day,count,weekday})=>{
      const label = day + ' · ' + formatMoney(count);
      const bar = storeButton(label,()=>{output.textContent = label;},'activity-bar');
      bar.style.setProperty('--height', Math.max(3,count/max*100)+'%');
      bar.title = label;
      if(sellerChart){
        bar.dataset.weekday=weekday;
        if(count===max)bar.classList.add('seller-activity-peak');
      }
      return bar;
    }));
    output.textContent = values[0].day + ' – ' + values.at(-1).day + ' · ' + formatMoney(values.reduce((s,v)=>s+v.count,0));
  }
  range.onchange = draw;
  draw();
  if(!sellerChart)card.append(range);
  card.append(graph,output);
  return card;
}
