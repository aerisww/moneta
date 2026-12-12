(()=>{'use strict';
const K={
    balance:'moneta.balance.v1',
    entries:'moneta.entries.v1',
    name:'moneta.userName.v1',
    setup:'moneta.setupComplete.v1'
}, $=id=>document.getElementById(id);
const icons={
    'Food & dining':'🍜',
    Transport:'🚇',
    Shopping:'🛍️',
    'Bills & utilities':'💡',
    Health:'✚',
    Entertainment:'🎟️',
    Education:'📚',
    Other:'✳',
    Deposit:'↗'
}, cash=n=>'₹'+new Intl.NumberFormat('en-IN',{maximumFractionDigits:0}).format(Math.abs(n)),iso=()=>{let d=new Date();return `${d.getFullYear()}-${('0'+(d.getMonth()+1)).slice(-2)}-${('0'+d.getDate()).slice(-2)}`},date=d=>new Date(d+'T12:00:00'),fmtDate=d=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(date(d)),shortDate=d=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short'}).format(date(d)),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function load(k, f) {
    try {let v=localStorage.getItem(k); return v===null?f:JSON.parse(v)}catch{
        return f
    }
}
let entries = load(K.entries, []);
if(!Array.isArray(entries)) entries=[];
entries=entries.filter(
    e=>e&&['expense','deposit'].includes(e.type)&&Number.isSafeInteger(e.amount)&&e.amount>0&&typeof e.id==='string'&&typeof e.date==='string'
);
let balance=load(K.balance,null);
if(!Number.isSafeInteger(balance)||balance<0){
    balance=entries.reduce((s, e)=>s+(e.type==='deposit'?e.amount:-e.amount), 0);
    balance=Math.max(0, balance)
}
let userName=load(K.name, ''), setupComplete=load(K.setup, false)===true;
let hasRendered=false, range='all', timer;
function toast(msg){
    $('toast').textContent=msg;
    $('toast').classList.add('show');
    clearTimeout(timer);
    timer=setTimeout(()=>$('toast').classList.remove('show'),2700)
}
function save(){
    try {
        localStorage.setItem(K.balance, String(balance));
        localStorage.setItem(K.entries, JSON.stringify(entries));
        return true
    }
    catch {
        toast('Could not save. Check your browser storage settings.');
        return false
    }
}
function page() {
    let route=['transactions','settings'].includes(location.hash.slice(1))?location.hash.slice(1):'dashboard';
    ['dashboard','transactions','settings'].forEach(routeId=>document.getElementById(routeId).classList.toggle('hidden',routeId!==route));
    $('page-name').textContent=route==='dashboard'?'Overview':route[0].toUpperCase()+route.slice(1);
    document.querySelectorAll('.nav').forEach(a=>a.classList.toggle('active',a.dataset.route===route));
    if(route==='transactions')ledger()
}
function ordered(){
    return [...entries].sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||'').localeCompare(b.createdAt||''))
}
function points(){
    let v=0;
    return ordered().map(e=>({date:e.date,value:v+=e.type==='deposit'?e.amount:-e.amount,id:e.id}))
}
function drawChart(){
    let svg=$('chart'),pts=points(),days=range==='week'?7:range==='month'?30:0;
    if(days){
        let d=date(iso());
        d.setDate(d.getDate()-days);
        let from=`${d.getFullYear()}-${('0'+(d.getMonth()+1)).slice(-2)}-${('0'+d.getDate()).slice(-2)}`;
        let cut=pts.filter(p=>p.date>=from);
        if(cut.length&&cut[0].date>from){
            let prior=pts.filter(p=>p.date<from).at(-1);
            cut.unshift(prior?{...prior,date:from}:{date:from,value:0,id:'start'})
        }
        pts=cut
    }
    let empty=pts.length===0;
    $('chart-empty').style.display=empty?'flex':'none';
    $('chart').style.display=empty?'none':'block';
    $('axis').style.display=empty?'none':'flex';
    if(empty){
        svg.innerHTML='';
        return
    }
    const W=800,H=250,L=52,R=12,T=15,B=20,iw=W-L-R,ih=H-T-B,vals=pts.map(p=>p.value),max=Math.max(...vals,1),min=Math.min(0,...vals),pad=Math.max((max-min)*.18,1),lo=Math.max(0,min-pad),hi=max+pad,y=v=>T+(hi-v)/(hi-lo)*ih,first=Date.parse(pts[0].date+'T12:00:00'),last=Date.parse(pts.at(-1).date+'T12:00:00');
    const baseX=i=>pts.length===1?L+iw/2:L+(Date.parse(pts[i].date+'T12:00:00')-first)/(last-first||1)*iw;let groups=new Map();
    pts.forEach((p,i)=>{
        if(!groups.has(p.date))groups.set(p.date,[]);
        groups.get(p.date).push(i)
    });
    const x=i=>{let group=groups.get(pts[i].date),pos=group.indexOf(i),span=Math.min(30,10*(group.length-1)),start=Math.max(L,Math.min(W-R-span,baseX(i)-span));return group.length===1?baseX(i):start+span*pos/(group.length-1)};let grid='',labels='';for(let i=0;i<=4;i++){let val=lo+(hi-lo)*i/4,yy=y(val);grid+=`<line class="gridline" x1="${L}" y1="${yy}" x2="${W-R}" y2="${yy}"/>`;labels+=`<text x="0" y="${yy+3}" fill="#777581" font-size="9" font-family="DM Sans,sans-serif">${esc(cash(val))}</text>`}let xy=pts.map((p,i)=>[x(i),y(p.value)]);if(pts.length===1)xy=[[L,y(pts[0].value)],[W-R,y(pts[0].value)]];let d=xy.map((p,i)=>`${i?'L':'M'} ${p[0]} ${p[1]}`).join(' '),area=`${d} L ${xy.at(-1)[0]} ${T+ih} L ${xy[0][0]} ${T+ih} Z`,dots=pts.length>1?pts.map((p,i)=>`<circle class="point" data-i="${i}" cx="${x(i)}" cy="${y(p.value)}" r="3.6"/>`).join(''):'';svg.innerHTML=`<defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#a883f7" stop-opacity=".24"/><stop offset="100%" stop-color="#a883f7" stop-opacity=".015"/></linearGradient></defs>${grid}${labels}<path d="${area}" fill="url(#fill)"/><path class="line" d="${d}"/>${dots}`;$('chart-label').textContent=`${pts.length} balance entr${pts.length===1?'y':'ies'}`;$('axis').innerHTML=`<span>${esc(shortDate(pts[0].date).toUpperCase())}</span><span>${esc(pts.length===1?'NOW':shortDate(pts.at(-1).date).toUpperCase())}</span>`;let tip=$('tooltip'),box=$('chart').getBoundingClientRect();svg.querySelectorAll('.point').forEach(el=>{let p=pts[+el.dataset.i];el.onmouseenter=()=>{tip.innerHTML=`<b>${esc(cash(p.value))}</b><br>${esc(fmtDate(p.date))}`;tip.style.left=(+el.getAttribute('cx')/W*box.width)+'px';tip.style.top=(+el.getAttribute('cy')/H*box.height)+'px';tip.style.display='block'};el.onmouseleave=()=>tip.style.display='none'})}
function recent(){
    let rows=[...entries].sort((a,b)=>(b.date+b.id).localeCompare(a.date+a.id)).slice(0,4);
    $('recent').innerHTML=rows.map(e=>`<div class="recent-row"><div class="recent-main"><span class="mark">${icons[e.type==='deposit'?'Deposit':e.category]||'✳'}</span><div class="titlebox"><div class="title">${esc(e.note||(e.type==='deposit'?'Money deposited':e.category))}</div><div class="subtitle">${esc(e.type==='deposit'?'Deposit':e.category)}</div></div></div><span class="category-name">${esc(e.type==='deposit'?'Deposit':e.category)}</span><span class="recent-date">${esc(shortDate(e.date))}</span><span class="recent-amount ${e.type==='deposit'?'positive':'negative'}">${e.type==='deposit'?'+':'−'}${cash(e.amount)}</span></div>`).join('');$('recent-empty').style.display=rows.length?'none':'block'}
function animateBalance(el,target){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
        el.textContent=cash(target);
        return
    }
    let started=0, duration=1150;
    const tick=now=>{
        if(!started)started=now;
        let t=Math.min(1,(now-started)/duration), ease=1-Math.pow(1-t,4), value=Math.round(target*ease);
        el.textContent=cash(value);
        if(t<1)requestAnimationFrame(tick);
        else el.textContent=cash(target)};
        el.textContent=cash(0);
        requestAnimationFrame(tick)
    }
function render(){
    let spent=entries.filter(e=>e.type==='expense').reduce((a, e)=>a+e.amount, 0), deposited=entries.filter(e=>e.type==='deposit').reduce((a, e)=>a+e.amount, 0);
    $('balance').textContent=cash(balance);
    $('preview').textContent=cash(balance);
    $('spent').textContent=cash(spent);
    $('deposited').textContent=cash(deposited);
    $('spent-note').textContent=spent?`●  ${entries.filter(e=>e.type==='expense').length} expense${entries.filter(e=>e.type==='expense').length===1?'':'s'} logged`:'●  No spending logged yet';$('deposit-note').textContent=deposited?`●  ${entries.filter(e=>e.type==='deposit').length} deposit${entries.filter(e=>e.type==='deposit').length===1?'':'s'} added`:'●  Your savings at a glance';drawChart();recent();if(location.hash==='#transactions')ledger()
}
function ledger(){
    let q=$('search').value.trim().toLowerCase(),type=$('filter').value, rows=[...entries].sort((a,b)=>(b.date+b.id).localeCompare(a.date+a.id)).filter(e=>(type==='all'||e.type===type)&&(!q||[e.note,e.category,e.type].join(' ').toLowerCase().includes(q)));
    $('count').textContent=entries.length;
    $('ledger-body').innerHTML=rows.map(e=>`<tr><td><div class="ledger-title"><span class="mark">${icons[e.type==='deposit'?'Deposit':e.category]||'✳'}</span><span>${esc(e.note||(e.type==='deposit'?'Money deposited':e.category))}</span></div></td><td>${esc(e.type==='deposit'?'Income / deposit':e.category)}</td><td>${esc(fmtDate(e.date))}</td><td><span class="badge ${e.type}">${e.type==='deposit'?'↑ Deposit':'↓ Expense'}</span></td><td class="right ${e.type==='deposit'?'positive':'negative'}">${e.type==='deposit'?'+':'−'}${cash(e.amount)}</td><td><button class="delete" data-id="${esc(e.id)}" aria-label="Delete transaction">×</button></td></tr>`).join('');
    $('ledger-empty').style.display=rows.length?'none':'flex'
}
function type(t){
    let dep=t==='deposit';
    $('type').value=t;
    document.querySelectorAll('.form-tab').forEach(b=>b.classList.toggle('active',b.dataset.type===t));
    $('category-field').style.display=dep?'none':'block';
    $('category').required=!dep;
    $('submit').innerHTML=dep?'↑ &nbsp;Add deposit':'↓ &nbsp;Add expense';
    $('preview-message').textContent=dep?'A new deposit will be added to your balance.':'A new expense will be deducted from your balance.'
}
$('form').addEventListener(
    'submit',
    ev=>{
        ev.preventDefault();
        let amount=Number($('amount').value),t=$('type').value;
        if(!Number.isSafeInteger(amount)||amount<1||amount>1e9){$('amount').setCustomValidity('Enter a whole rupee amount between ₹1 and ₹1,000,000,000.');
            $('amount').reportValidity();$('amount').setCustomValidity('');
            return
        }
        if(t==='expense'&&amount>balance){
            $('amount').setCustomValidity('This expense is greater than your current balance. Add a deposit first or enter a smaller amount.');
            $('amount').reportValidity();
            $('amount').setCustomValidity('');
            return
        }
        let d=$('date').value;
        if(!d||d>iso()){
            toast('Choose a valid date today or earlier.');
            return
        }
        let e={
            id:Date.now()+'-'+Math.random().toString(36).slice(2,8),
            type:t,
            amount,
            date:d,
            category:t==='deposit'?'Deposit':$('category').value,
            note:$('note').value.trim(),
            createdAt:new Date().toISOString()
        };
        balance+=t==='deposit'?amount:-amount;
        entries.push(e);
        if(!save()){
            balance-=t==='deposit'?amount:-amount;
            entries.pop();
            return
        }
        $('amount').value='';
        $('note').value='';
        render();
        toast(t==='deposit'?'Deposit added to your balance.':'Expense added to your ledger.')
    }
);
$('ledger-body').addEventListener(
    'click',
    ev=>{
        let b=ev.target.closest('[data-id]');
        if(!b)return;
        let e=entries.find(x=>x.id===b.dataset.id);
        if(!e)return;
        entries=entries.filter(x=>x.id!==e.id);
        balance=Math.max(0,balance+(e.type==='deposit'?-e.amount:e.amount));
        if(save()){
            render();
            toast('Transaction removed and balance updated.')
        }
    }
);
document.querySelectorAll('.form-tab').forEach(b=>b.addEventListener('click',()=>type(b.dataset.type)));
document.querySelectorAll('.range').forEach(b=>b.addEventListener('click',()=>{
    range=b.dataset.range;
    document.querySelectorAll('.range').forEach(x=>x.classList.toggle('active',x===b));
    drawChart()
}));$('search').addEventListener('input',ledger);
$('filter').addEventListener('change',ledger);
window.addEventListener('hashchange',()=>{
    page();
    window.scrollTo(0,0)});
    $('date').value=iso();
    $('date').max=iso();
    $('today').textContent=new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short'}).format(new Date());
    $('menu').addEventListener('click',()=>{$('sidebar').classList.toggle('open');$('backdrop').classList.toggle('visible')});
    $('backdrop').addEventListener('click',()=>{$('sidebar').classList.remove('open');$('backdrop').classList.remove('visible')});
    document.querySelectorAll('.nav').forEach(a=>a.addEventListener('click',()=>{$('sidebar').classList.remove('open');
        $('backdrop').classList.remove('visible')}));$('privacy-info').addEventListener('click',()=>toast('Your balance and transactions stay in this browser.'));
        const themeKey='moneta.theme.v1';
        function applyTheme(mode){
            document.documentElement.dataset.theme=mode;
            $('theme-toggle').checked=mode==='light';
            $('theme-label').textContent=mode==='light'?'Light mode':'Dark mode'}applyTheme(load(themeKey,'dark')==='light'?'light':'dark');
            $('theme-toggle').addEventListener(
                'change',
                ()=>{
                    let t=$('theme-toggle').checked?'light':'dark';
                    applyTheme(t);
                    try{
                        localStorage.setItem(themeKey,JSON.stringify(t))
                    }
                    catch{
                        toast('Could not save the theme preference.')
                    }
                }
            );
            $('export-data').addEventListener(
                'click',
                ()=>{
                    let blob=new Blob(
                        [
                            JSON.stringify(
                                {
                                    app:'moneta',
                                    version:1,
                                    balance,
                                    entries,
                                    userName,
                                    setupComplete
                                },
                                null, 2
                            )
                        ],
                        {type:'application/json'}
                    ),
                    url=URL.createObjectURL(blob),
                    a=document.createElement('a');
                    a.href=url;
                    a.download=`moneta-backup-${iso()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast('Your data export is ready.')
                }
            );
            $('import-data').addEventListener(
                'click',
                ()=>$('import-file').click()
            );
            $('import-file').addEventListener(
                'change',
                async ev=>{
                    let file=ev.target.files[0];
                    if(!file)return;
                    try{
                        let data=JSON.parse(await file.text());
                        if(data.app!=='moneta'||data.version!==1||!Number.isSafeInteger(data.balance)||data.balance<0||!Array.isArray(data.entries)||!data.entries.every(e=>e&&typeof e.id==='string'&&['expense','deposit'].includes(e.type)&&Number.isSafeInteger(e.amount)&&e.amount>0&&typeof e.date==='string'))throw Error();
                        let old={balance,entries};
                        balance=data.balance;
                        entries=data.entries;
                        userName=typeof data.userName==='string'?data.userName:'';
                        setupComplete=data.setupComplete===true;
                        if(!save()){
                            balance=old.balance;
                            entries=old.entries;
                            return
                        }
                        localStorage.setItem(K.name,JSON.stringify(userName));
                        localStorage.setItem(K.setup,JSON.stringify(setupComplete));
                        personalize();
                        showSetup();
                        render();
                        toast('Data imported successfully.')
                    }
                    catch {
                        toast('That file is not a valid Moneta export.')
                    }
                    finally {
                        ev.target.value=''
                    }
                }
            );
            $('reset-data').addEventListener(
                'click',
                ()=>{
                    if(!confirm('Reset Moneta? This permanently removes the saved balance, transactions, and theme from this browser.'))return;
                    try {
                        [K.balance,K.entries,K.name,K.setup,themeKey].forEach(k=>localStorage.removeItem(k));
                        balance=0;
                        entries=[];
                        userName='';
                        setupComplete=false;
                        applyTheme('dark');
                        render();
                        page();
                        showSetup();
                        toast('Moneta has been reset.')
                    }
                    catch{
                        toast('Could not clear saved data.')
                    }
                }
            );
            function personalize(){
                let label=userName||'Your finances';
                $('profile-name').textContent=label;
                $('profile-avatar').textContent=label.trim().charAt(0).toUpperCase()||'Y';$('welcome-message').textContent=userName?`Welcome back, ${userName}. This is your current overview.`:'A little more clarity, every day.'}
                function showSetup(){
                    $('setup-backdrop').classList.toggle('visible',!setupComplete);
                    if(!setupComplete){
                        $('setup-name').value=userName;
                        setTimeout(()=>$('setup-name').focus(),50)
                    }
                }
                $('setup-form').addEventListener(
                    'submit',
                    ev=>{
                        ev.preventDefault();
                        let value=$('setup-name').value.trim();
                        if(!value){
                            $('setup-name').focus();
                            return
                        }
                        try {
                            localStorage.setItem(K.name, JSON.stringify(value));
                            localStorage.setItem(K.setup, JSON.stringify(true));
                            userName=value;
                            setupComplete=true;
                            personalize();
                            showSetup()
                        }
                        catch {
                            toast('Could not save setup. Check your browser storage settings.')
                        }
                    }
                );
                personalize();
                showSetup();
                type('expense');
                page();
                render()
})();
