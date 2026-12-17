// Harness de teste do PDF de orçamento (renderElegantQuote), sem abrir o app.
// Extrai a função direto de src/App.jsx e gera um PDF de exemplo (Challenger, serviço em "Ficha").
// Uso: npm i --no-save jspdf@2.5.1 && node scripts/pdf-test.cjs saida.pdf
// Variações: troque perf:true/false e divisionName ("OSC Group" / "OSC Finishing Division") nos dados abaixo.
// Cobrança parcial: node scripts/pdf-test.cjs saida.pdf parcial  (gera saida-perf.pdf e saida-fin.pdf)
// Extrato da OS: node scripts/pdf-test.cjs saida.pdf extrato  (gera saida-ambas.pdf e saida-fin.pdf)
// OS comum (carro em serviço, sem ficha): node scripts/pdf-test.cjs saida.pdf os  (título "Ordem de serviço")
// Orçamento (Agendamentos > Orçamentos): node scripts/pdf-test.cjs saida.pdf orcamento  (gera saida-perf.pdf e saida-fin.pdf)
// Financeiro (acertos internos): node scripts/pdf-test.cjs saida.pdf financeiro  (gera saida-perf.pdf e saida-fin.pdf)
// Conferência de entrega: node scripts/pdf-test.cjs saida.pdf entrega  (gera saida-perf.pdf e saida-fin.pdf)
// OS fechada da Finishing pelo histórico: node scripts/pdf-test.cjs saida.pdf fechadafd
// PDF total do histórico (várias OSs fechadas): node scripts/pdf-test.cjs saida.pdf total  (gera saida-misto.pdf e saida-fin.pdf)
// Depois: pdftoppm -r 70 -png saida.pdf pag   (e olhe cada página)
const {jsPDF}=require('jspdf');
const isInternalTask=t=>false;
const loadJsPDF=async()=>jsPDF; 
const fmtD=()=>"13/11/2026"; const fmtOS=n=>"OS-"+String(n).padStart(3,"0"); const fmtOSFD=n=>"FD-"+String(n).padStart(3,"0");
const payDate=v=>new Date(v+"T12:00:00");
const vehModelOnly=v=>{const b=String(v?.brand||"").trim(),m=String(v?.model||"").trim();return b&&m.toUpperCase().startsWith(b.toUpperCase()+" ")?m.slice(b.length+1):m;};
const vehTitle=v=>{const b=String(v?.brand||"").trim(),m=vehModelOnly(v);return b?(m?`${b} ${m}`:b):m;};
const payMethodLabel=m=>({pix:"Pix",dinheiro:"Dinheiro",cartao:"Cartão"}[String(m||"").toLowerCase()]||m||"");
const CHECKLIST_ITEMS=[{id:"a",label:"Arranhões na lataria"},{id:"b",label:"Painel de instrumentos"},{id:"c",label:"Estofamento"}];
const buildCatOrder=ts=>[...new Set(ts.map(t=>t.category||null))];
const importFinal=p=>Number(p.amount)*Number(p.rate)*(1+p.taxPct/100)+Number(p.extra||0)-Number(p.discount||0);
const taskCost=(t,dr)=>{const rate=t.ratePerHour!=null?Number(t.ratePerHour):dr;const g=Number(t.hours||0)*rate;const d=Math.min(Number(t.discount||0),g);const labor=t.warranty?0:Math.max(0,g-d);const mat=(t.materials||[]).reduce((s,m)=>m.noCharge?s:s+(m.fromStock?m.cost:m.cost*(1+(m.markup!=null?m.markup:50)/100))*(m.qty||1),0);const freight=(t.materials||[]).reduce((s,m)=>s+Number(m.freight||0),0);return{laborGross:g,discount:d,labor,mat,freight,total:labor+mat+freight,rateType:t.rateType||"hour"};};
const SPEC_SECTIONS=[
  {k:"escopo",label:"Escopo do trabalho",hint:"O que será feito, em linhas curtas (uma por linha) ou em um parágrafo"},
  {k:"etapas",label:"Etapas",hint:"Uma etapa por linha, na ordem em que acontecem"},
  {k:"materiais",label:"Materiais e acabamento",hint:"Um item por linha: tintas, verniz, peças, acabamentos"},
  {k:"prazo",label:"Prazo estimado",hint:"Ex.: 15 a 20 dias úteis"},
  {k:"garantia",label:"Garantia",hint:"Ex.: 12 meses contra defeitos de pintura"},
];
const specHasContent=t=>!!(t&&t.spec&&SPEC_SECTIONS.some(x=>String(t.spec[x.k]||"").trim()));
const pdfImg=async(u)=>{const b=require('fs').readFileSync(require('path').join(__dirname,'..','public')+u.replace('osc-group-logo-light','osc-group-full-light'));return {d:'data:image/png;base64,'+b.toString('base64'),w:660,h:178,fmt:'PNG'}};

const __fs=require('fs'), __path=require('path');
const __app=__fs.readFileSync(__path.join(__dirname,'..','src','App.jsx'),'utf8');
const __a=__app.indexOf('async function renderElegantQuote(o) {');
let __fn=__app.slice(__a); __fn=__fn.slice(0,__fn.indexOf('\n}\n')+3).replace('doc.save(fileName);','require("fs").writeFileSync(fileName,Buffer.from(doc.output("arraybuffer")));');
eval('globalThis.renderElegantQuote='+__fn.replace('async function renderElegantQuote','async function'));
const __ext=(sig,name)=>{const a=__app.indexOf(sig);let f=__app.slice(a);f=f.slice(0,f.indexOf('\n}\n')+3);eval('globalThis.'+name+'='+f.replace(/^(async )?function \w+/,'$1function'));};
__ext('async function generatePartialChargePDF(','generatePartialChargePDF');
__ext('async function generateStatementPDF(','generateStatementPDF');
__ext('async function generateClosedStatementPDF(','generateClosedStatementPDF');
__ext('function partialChargeItems(','partialChargeItems');
__ext('function quoteToPdfTasks(','quoteToPdfTasks');
__ext('async function generateBudgetPDF(','generateBudgetPDF');
for(const nm of ['quoteItemTotal','quoteApprovedSet','QX_KEYS','quoteExtraValue','histOsLabel']){const a=__app.indexOf('const '+nm+'=');eval('globalThis.'+nm+'='+__app.slice(a,__app.indexOf('\n',a)).replace('const '+nm+'=',''));}
__ext('function quoteItemToTask(','quoteItemToTask');
__ext('function quoteCalc(','quoteCalc');
__ext('function partialChargeBuild(','partialChargeBuild');
const renderElegantQuote=(...a)=>globalThis.renderElegantQuote(...a);

const tests=async()=>{
 const esc="Remoção e reinstalação dos dois cabeçotes do motor 6.1 HEMI V8, equipado com sistema de sobrealimentação ProCharger, visando à substituição das juntas de vedação originais por juntas de alta performance Cometic MLS e à instalação de prisioneiros de cabeçote reforçados.\n\nO serviço contempla a desmontagem criteriosa dos componentes periféricos necessários ao acesso, incluindo elementos do sistema ProCharger, coletores de admissão e escapamento, componentes auxiliares e conjunto de acionamento das válvulas.\n\nApós a remoção, os cabeçotes serão encaminhados à retífica especializada para conferência de planicidade e avaliação do acabamento superficial, verificando sua compatibilidade com as exigências das juntas MLS. As superfícies de assentamento do bloco também serão inspecionadas e preparadas para a montagem.\n\nA reinstalação será realizada com juntas Cometic MLS e prisioneiros de cabeçote, observando os procedimentos específicos de limpeza, preparação das roscas, lubrificação dos elementos de fixação e sequência de aperto estabelecidos pelos respectivos fabricantes.\n\nO serviço será concluído com a remontagem dos componentes removidos, reinstalação do sistema ProCharger, reposição dos fluidos necessários e realização de verificações de estanqueidade e funcionamento do conjunto mecânico.";
 const etapas=["Preparação do veículo e drenagem dos fluidos necessários","Remoção dos componentes do sistema ProCharger que interferem no acesso aos cabeçotes","Desmontagem dos coletores de admissão e escapamento e demais periféricos","Remoção das tampas de válvulas, balancins e varetas","Remoção dos dois cabeçotes do motor","Encaminhamento dos cabeçotes para conferência de planicidade e acabamento superficial em retífica especializada","Inspeção das superfícies de assentamento do bloco e avaliação das condições gerais dos componentes desmontados","Limpeza e preparação criteriosa das superfícies de assentamento para instalação das juntas MLS","Limpeza, inspeção das roscas e instalação dos prisioneiros de cabeçote conforme especificações do fabricante","Posicionamento das juntas Cometic MLS e instalação dos cabeçotes","Aplicação da sequência de aperto e torque especificados para o conjunto de fixação utilizado","Reinstalação dos componentes do trem de válvulas e tampas dos cabeçotes","Remontagem dos coletores, periféricos e sistema ProCharger","Reposição dos fluidos e verificação dos sistemas auxiliares","Partida inicial, inspeção de vazamentos e testes de funcionamento"];
 const mats=["Juntas de cabeçote Cometic MLS de alta performance, com espessura e aplicação adequadas ao motor","Kit de prisioneiros de cabeçote de alta resistência, compatível com o motor 6.1 HEMI","Juntas e elementos de vedação dos componentes desmontados, conforme necessário","Lubrificante de montagem e fixação conforme especificações do fabricante dos prisioneiros","Fluido de arrefecimento conforme especificação do fabricante","Materiais de limpeza e preparação das superfícies de assentamento","Conferência do acabamento superficial e compatibilidade com as juntas MLS","Aplicação dos procedimentos específicos de montagem e torque do conjunto de fixação"];
 const prazo="Estimativa de 38 horas técnicas de mão de obra, com prazo previsto de 10 a 15 dias úteis, condicionado à disponibilidade das peças importadas e à conclusão da retífica dos cabeçotes pelo prestador especializado.";
 const gar="Garantia de 90 dias sobre os serviços de mão de obra executados, observadas as condições legais aplicáveis.\nA garantia não abrange danos decorrentes de causas externas ao serviço, como detonação, superaquecimento, falhas de alimentação ou ignição, utilização inadequada ou condições de sobrealimentação incompatíveis com a integridade do conjunto mecânico, desde que não decorrentes de falha na execução do serviço.\nEventuais irregularidades identificadas durante a desmontagem, incluindo necessidade de usinagem, reparo de roscas ou correções adicionais no bloco e nos cabeçotes, serão comunicadas e orçadas separadamente, mediante aprovação prévia.";
 const t1={id:"1",vehicleId:"v",label:"Remoção e reinstalação dos cabeçotes",hours:38,ratePerHour:420,discount:0,division:"performance",featured:true,category:"Projeto",materials:[],spec:{escopo:esc,etapas:etapas.join("\n"),materiais:mats.join("\n"),prazo,garantia:gar}};
 const t2={id:"2",vehicleId:"v",label:"Retífica dos cabeçotes",hours:1,ratePerHour:2260,discount:0,division:"performance",outsourced:true,category:"Motor",materials:[]};
 const vehicle={model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo",osNumber:174,importParts:[{name:"Kit de junta superior Cometic",amount:497.70,rate:5.0,taxPct:60,status:"A caminho"},{name:"Prisioneiros de cabeçote ARP",amount:419.99,rate:5.0,taxPct:60,status:"A caminho"}]};
 await globalThis.renderElegantQuote({vehicle,ts:[t1,t2],warrantyTs:[],client:{name:"Alessandro Valentino Biond Cioffi",phone:"21975166070"},employee:{name:"OSC"},company:{name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"},defaultRate:420,accent:[221,139,52],accentText:[190,105,25],divisionName:"OSC Group",osLabel:"OS-174",notes:"",checklist:[],perf:true,payments:[],osDiscountPct:0,tagline:"x",fileName:process.argv[2]||"teste-orcamento.pdf"});
};
const parcial=async()=>{
 const out=(process.argv[2]||"parcial.pdf").replace(/\.pdf$/,"");
 const company={name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"};
 const client={name:"Alessandro Valentino Biond Cioffi",phone:"21975166070"};
 const tasks=[
  {id:"a",vehicleId:"v",label:"Troca de óleo e filtros",hours:1.5,ratePerHour:300,division:"performance",category:"Manutenção",done:true,materials:[{name:"Óleo 5W30 sintético",brand:"Motul",qty:7,cost:60,markup:50},{name:"Filtro de óleo",brand:"Mopar",qty:1,cost:80,markup:50},{name:"Filtro de ar",qty:1,cost:120,markup:50}]},
  {id:"b",vehicleId:"v",label:"Remoção e reinstalação dos cabeçotes",hours:38,ratePerHour:420,discount:500,division:"performance",category:"Motor",materials:[{name:"Juntas Cometic MLS",qty:2,cost:900,markup:30,freight:80}]},
  {id:"c",vehicleId:"v",label:"Pendência interna",hours:0,division:"performance",materials:[]},
  {id:"d",vehicleId:"v",label:"Reaperto do coletor",hours:2,warranty:true,division:"performance",materials:[]},
  {id:"e",vehicleId:"v",label:"Pintura do capô",hours:10,ratePerHour:250,division:"finishing",category:"Pintura",materials:[{name:"Verniz HS",qty:1,cost:300,markup:50},{name:"Lixas",qty:10,cost:5,markup:50}]},
  {id:"f",vehicleId:"v",label:"Polimento técnico",hours:6,ratePerHour:250,division:"finishing",category:"Polimento",materials:[]},
 ];
 const vehicle={id:"v",model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo",osNumber:174,osNumberFinishing:31,osDiscountPct:10,
  tows:[{origin:"Barra",destination:"Oficina",value:350}],importParts:[{name:"Prisioneiros de cabeçote ARP",amount:419.99,rate:5.0,taxPct:60}]};
 // Performance: óleo só peças (sem MO e sem filtro de ar), cabeçotes inteiro, garantia, reboque e peça importada
 const ip=partialChargeItems({vehicle,tasks,isFD:false,defaultRate:300});
 console.log("chaves:",[...ip.blocks.flatMap(b=>b.items),...ip.ex].map(x=>x.key).join("  "));
 const sp=new Set(["a:M:óleo 5w30 sintético|motul#1","a:M:filtro de óleo|mopar#1","b:L","b:M:juntas cometic mls|#1","w:d","x:tow:barra|oficina#1","x:imp:prisioneiros de cabeçote arp#1"]);
 const bp=partialChargeBuild({vehicle,tasks,isFD:false,defaultRate:300,sel:sp});
 console.log("Performance: tarefas",bp.ts.map(t=>t.label),"itens",bp.items.length,"total",bp.total.toFixed(2));
 await generatePartialChargePDF({vehicle:bp.vehicle,isFD:false,ts:bp.ts,warrantyTs:bp.warrantyTs,client,employee:{name:"OSC"},company,defaultRate:300,number:2});
 // Finishing: só a MO da pintura e o polimento
 const sf=new Set(["e:L","f:L"]);
 // remover uma peça antes não muda a chave das outras
 const t2=tasks.map(t=>t.id==="a"?{...t,materials:t.materials.slice(1)}:t);
 const k2=partialChargeItems({vehicle,tasks:t2,isFD:false,defaultRate:300}).blocks[0].items.map(x=>x.key);
 console.log("após remover o óleo:",k2.join("  "));
 const bf=partialChargeBuild({vehicle,tasks,isFD:true,defaultRate:300,sel:sf});
 console.log("Finishing: tarefas",bf.ts.map(t=>t.label),"total",bf.total.toFixed(2));
 await generatePartialChargePDF({vehicle:bf.vehicle,isFD:true,ts:bf.ts,warrantyTs:bf.warrantyTs,client,employee:{name:"OSC"},company,defaultRate:300});
};
const extrato=async()=>{
 const out=(process.argv[2]||"extrato.pdf").replace(/\.pdf$/,"");
 const company={name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"};
 const client={name:"Alessandro Valentino Biond Cioffi"};
 const tasks=[
  {id:"a",vehicleId:"v",label:"Troca de óleo e filtros",hours:1.5,ratePerHour:300,division:"performance",category:"Manutenção",done:true,materials:[{name:"Óleo 5W30 sintético",brand:"Motul",qty:7,cost:60,markup:50},{name:"Filtro de óleo",qty:1,cost:80,fromStock:true}]},
  {id:"b",vehicleId:"v",label:"Remoção e reinstalação dos cabeçotes",hours:38,ratePerHour:420,discount:500,division:"performance",category:"Motor",materials:[{name:"Juntas Cometic MLS",qty:2,cost:900,markup:30,freight:80,estimated:true}]},
  {id:"d",vehicleId:"v",label:"Reaperto do coletor",hours:2,warranty:true,division:"performance",materials:[]},
  {id:"e",vehicleId:"v",label:"Pintura do capô",hours:10,ratePerHour:250,division:"finishing",category:"Pintura",done:true,materials:[{name:"Verniz HS",qty:1,cost:300,markup:50}]},
 ];
 const vehicle={id:"v",model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo",osNumber:174,osNumberFinishing:31,osDiscountPct:10,enteredAt:"2026-11-01",enteredAtFinishing:"2026-11-10",
  fuels:[{type:"Gasolina",value:200}],tows:[{origin:"Barra",destination:"Oficina",value:350}],importParts:[{name:"Prisioneiros de cabeçote ARP",amount:419.99,rate:5.0,taxPct:60}]};
 const payments=[{vehicleId:"v",amount:5000,method:"pix",paidAt:"2026-11-05"},{vehicleId:"v",amount:1500,method:"pix",paidAt:"2026-11-12",division:"finishing"}];
 const tc=t=>taskCost(t,300).total; const lab=ts=>ts.reduce((s,t)=>s+taskCost(t,300).labor,0);
 const perfT=tasks.filter(t=>t.division==="performance"), finT=tasks.filter(t=>t.division==="finishing");
 const esperado=perfT.reduce((s,t)=>s+tc(t),0)+200+350+importFinal(vehicle.importParts[0])-lab(perfT)*0.10+finT.reduce((s,t)=>s+tc(t),0);
 console.log("total esperado (fórmula da tela):",esperado.toFixed(2));
 await globalThis.generateStatementPDF({vehicle,tasks,client,company,defaultRate:300,payments});
 require("fs").renameSync(`extrato-EDU2J19-${new Date().toISOString().slice(0,10)}.pdf`,out+"-ambas.pdf");
 const v2={...vehicle,enteredAt:null,osNumber:null};
 await globalThis.generateStatementPDF({vehicle:v2,tasks:finT,client,company,defaultRate:300,payments});
 require("fs").renameSync(`extrato-EDU2J19-${new Date().toISOString().slice(0,10)}.pdf`,out+"-fin.pdf");
 // OS fechada: retrato gravado + pagamento ligado à OS; total gravado 22.000 (desconto no fechamento)
 const h={id:"h1",division:"performance",os_number:150,delivered_at:"2026-10-19T15:00:00Z",total_value:22000,discount_note:"Fidelidade",os_discount_pct:10,fuel_cost:0,fuels:[{type:"Gasolina",value:200}],tows:[{origin:"Barra",destination:"Oficina",value:350}],freights:[],import_parts:[],tasks_snapshot:tasks.filter(t=>t.division==="performance").map(t=>({...t,done:true}))};
 await globalThis.generateClosedStatementPDF({h,vehicle,client,company,defaultRate:300,payments:[{osHistoryId:"h1",amount:22000,method:"pix",paidAt:"2026-10-19"}]});
 require("fs").renameSync("extrato-EDU2J19-OS-150.pdf",out+"-fechada.pdf");
};
const orcamento=async()=>{
 const out=(process.argv[2]||"orcamento.pdf").replace(/\.pdf$/,"");
 const company={name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"};
 const day=new Date().toISOString().slice(0,10);
 const items=[
  {label:"Revisão completa",hours:3,price:1260,category:"Manutenção",materials:[{name:"Óleo 5W30",brand:"Motul",qty:7,cost:60,markup:50},{name:"Filtro de óleo",qty:1,cost:80,markup:0,stockId:"s1"}]},
  {label:"Alinhamento e balanceamento",outsourced:true,price:250},
  {label:"Troca de pastilhas dianteiras",hours:1.5,price:630,category:"Freios",materials:[{name:"Pastilhas cerâmicas",qty:1,cost:420,markup:40}]},
  {label:"Tarefa interna sem valor",hours:0,price:0},
 ];
 items[2].discount=100; items.push({label:"Reaperto do coletor",hours:1,price:420,warranty:true});
 const extras={osDiscountPct:10,importParts:[{name:"Prisioneiros ARP",cur:"USD",amount:419.99,rate:5,taxPct:60,extra:50,discount:0,taskRef:"Revisão completa"}],freights:[{origin:"SP",destination:"RJ",description:"Peças",value:180,taskRef:"Troca de pastilhas dianteiras"}],tows:[{origin:"Barra",destination:"Oficina",value:350}],fuels:[{type:"Gasolina",value:200}]};
 const qq={division:"performance",items,extras};
 console.log("total esperado (tela):",quoteCalc(qq).total.toFixed(2));
 const qp={...qq,status:"approved",approvedItems:[{...items[0],idx:0},{...items[1],idx:1}]};
 console.log("aprovação parcial (sem pastilhas e frete ligado a ela):",quoteCalc(qp,{approvedOnly:true}).total.toFixed(2));
 await globalThis.generateBudgetPDF({quote:{division:"performance",items,extras,tempName:"Cliente Novo",tempPhone:"21999998888",tempModel:"BMW 320i",tempPlate:"ABC1D23",tempVehicle:{year:2019,color:"Branco"}},client:null,vehicle:null,company,defaultRate:420});
 require("fs").renameSync(`orcamento-ABC1D23-${day}.pdf`,out+"-perf.pdf");
 const fi=[{label:"Pintura completa",hours:1,price:18000,category:"Pintura",materials:[{name:"Verniz HS",qty:2,cost:300,markup:50}]},{label:"Polimento técnico",price:1500}];
 console.log("total esperado fin:",fi.reduce((s,it)=>s+quoteItemTotal(it),0).toFixed(2));
 await globalThis.generateBudgetPDF({quote:{division:"finishing",items:fi},client:{name:"Alessandro",phone:"21966816241"},vehicle:{model:"Porsche 911",plate:"EDU2J19",year:2015},company,defaultRate:420});
 require("fs").renameSync(`orcamento-finishing-EDU2J19-${day}.pdf`,out+"-fin.pdf");
};
const osComum=async()=>{
 const t={id:"a",vehicleId:"v",label:"Troca de óleo e filtros",hours:1.5,ratePerHour:300,division:"performance",category:"Manutenção",materials:[{name:"Óleo 5W30",qty:7,cost:60,markup:50}]};
 await globalThis.renderElegantQuote({vehicle:{model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,osNumber:174},ts:[t],warrantyTs:[],client:{name:"Cliente"},employee:{name:"OSC"},company:{name:"OSC Group"},defaultRate:300,accent:[221,139,52],accentText:[190,105,25],divisionName:"OSC Group",osLabel:"OS-174",notes:"",checklist:[],perf:true,payments:[],osDiscountPct:0,tagline:"OSC Group",fileName:process.argv[2]||"os.pdf"});
};
async function financeiro(){
 const out=(process.argv[2]||"financeiro.pdf").replace(/\.pdf$/,"");
 const a=__app.indexOf('async function generateFinancePDF(');let f=__app.slice(a);f=f.slice(0,f.indexOf('\n}\n')+3);
 f=f.replace(/doc\.save\(([^;]*)\);/,'require("fs").writeFileSync(globalThis.__finOut,Buffer.from(doc.output("arraybuffer")));');
 if(typeof globalThis.fmtBRL!=="function") globalThis.fmtBRL=v=>"R$ "+Number(v||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
 eval('globalThis.generateFinancePDF='+f.replace('async function generateFinancePDF','async function'));
 // conta única (finResult e auxiliares)
 if(typeof globalThis.todayISO!=="function") globalThis.todayISO=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"America/Sao_Paulo"});
 {const b=__app.slice(__app.indexOf('const finDay='),__app.indexOf('async function generateFinancePDF('));(0,eval)(b.replace(/^const (finDay|finMonthRange)=/gm,'globalThis.$1='));}
 const vehicles=[{id:"v1",model:"911 Carrera",plate:"EDU2J19",year:2015,enteredAt:"2026-11-03T12:00:00Z"},{id:"v2",model:"Dodge Challenger SRT8",plate:"ABC1D23",year:2010,enteredAt:"2026-11-12T12:00:00Z"}];
 const internalTransfers=[
  {id:"t1",vehicle_id:"v1",os_number:17,division_from:"finishing",division_to:"performance",amount:6662.91,reason:"Peças da Finishing pagas pela Performance (automático)",date:"2026-11-20",auto:true,source_key:"auto-parts-fd:v1:17"},
  {id:"t2",vehicle_id:"v2",os_number:174,division_from:"performance",division_to:"finishing",amount:450,reason:"Polimento do carro da Performance",date:"2026-11-25",auto:false},
  {id:"t3",vehicle_id:null,os_number:null,division_from:"finishing",division_to:"performance",amount:130,reason:"",date:"2026-10-01",auto:false}];
 const payments=[{id:"p",vehicleId:"v1",division:"finishing",amount:1000,method:"pix",paidAt:"2026-11-10"},{id:"p2",vehicleId:"v2",division:"performance",amount:8500,method:"pix",paidAt:"2026-11-14"},{id:"p3",vehicleId:null,saleId:"s1",division:"performance",amount:1200,method:"pix",paidAt:"2026-11-16",note:"Venda nº 12 · aporte"}];
 const expenses=[{id:"e1",name:"Insumos: Lixa 320",amount:180.5,category:"insumos",division:"ambos",recurrent:false,date:"2026-11-05T12:00:00Z"},{id:"e2",name:"Aluguel",amount:6000,category:"aluguel",division:"performance",recurrent:true,date:"2026-10-01T12:00:00Z"},{id:"e3",name:"Insumos: Massa",amount:90,category:"insumos",division:"finishing",recurrent:false,date:"2026-11-08T12:00:00Z"}];
 const tasks=[{id:"k1",vehicleId:"v2",division:"performance",label:"Freios",materials:[{name:"Pastilhas dianteiras",cost:420,qty:1,markup:50,freight:25},{name:"Disco",cost:900,qty:2,bought:false}]},{id:"k2",vehicleId:"v1",division:"finishing",label:"Grade",materials:[{name:"Grade americana",cost:3300,qty:1,markup:0,orderedAt:"2026-11-21T12:00:00Z"}]}];
 {const b=__app.slice(__app.indexOf('const outsCostOf='),__app.indexOf('const outsSummary='));(0,eval)(b.replace(/^const outsCostOf=/m,'globalThis.outsCostOf='));}
 // terceirizados: com custo (concluído em nov), sem custo, custo maior que o valor, garantia (ignora custo)
 tasks.push({id:"o1",vehicleId:"v2",division:"performance",label:"Retífica do cabeçote",outsourced:true,hours:1,ratePerHour:2500,rateType:"qty",outsourcedCost:1800,completedAt:"2026-11-18T12:00:00Z",materials:[]},
  {id:"o2",vehicleId:"v2",division:"performance",label:"Alinhamento 3D",outsourced:true,hours:1,ratePerHour:180,rateType:"qty",completedAt:"2026-11-19T12:00:00Z",materials:[]},
  {id:"o3",vehicleId:"v1",division:"finishing",label:"Martelinho de ouro",outsourced:true,hours:1,ratePerHour:300,rateType:"qty",outsourcedCost:350,completedAt:"2026-11-21T12:00:00Z",materials:[]},
  {id:"o4",vehicleId:"v2",division:"performance",label:"Garantia retífica",outsourced:true,warranty:true,outsourcedCost:500,completedAt:"2026-11-22T12:00:00Z",materials:[]});
 const osHistory=[{vehicle_id:"v1",division:"performance",delivered_at:"2026-11-28T15:00:00Z",tasks_snapshot:[{label:"Revisão",materials:[{name:"Óleo 5W30",cost:60,qty:7,markup:50}]},{label:"Usinagem",outsourced:true,hours:1,ratePerHour:900,rateType:"qty",outsourcedCost:650,materials:[]}]}];
 const base={from:"2026-11-01",to:"2026-11-30",payments,expenses,internalTransfers,vehicles,clients:[],tasks,defaultRate:420,osHistory,adminRole:"owner",sales:[],stock:[]};
 globalThis.__finOut=out+"-perf.pdf"; await globalThis.generateFinancePDF({...base,finDiv:"performance"});
 globalThis.__finOut=out+"-fin.pdf"; await globalThis.generateFinancePDF({...base,finDiv:"finishing"});
 console.log("ok",out+"-perf.pdf",out+"-fin.pdf");
}
async function entrega(){
 const out=(process.argv[2]||"entrega.pdf").replace(/\.pdf$/,"");
 __ext('function buildDeliveryInfo(','buildDeliveryInfo');
 const a=__app.indexOf('async function generateDeliveryCheckPDF(');let f=__app.slice(a);f=f.slice(0,f.indexOf('\n}\n')+3);
 eval('globalThis.generateDeliveryCheckPDF='+f.replace('async function generateDeliveryCheckPDF','async function'));
 const emps=[{id:"e1",name:"Pedro Vitoriano"},{id:"e2",name:"Bruno Teixeira"}];
 const vehicle={id:"v",model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo",osNumber:174,osNumberFinishing:31,enteredAt:"2026-11-01",enteredAtFinishing:"2026-11-05",mechanicIds:["e1","e2"]};
 const tasks=[{id:"t1",label:"Pintura de capô",category:"Pintura",done:true},{id:"t2",label:"Polimento técnico",category:"Acabamento / Finalização",done:true}];
 const dc={t1:{by:"Gestor",at:"2026-12-02T10:00:00Z"},t2:{by:"Pedro Vitoriano",at:"2026-12-02T10:05:00Z"}};
 for(const [isFD,suf] of [[false,"perf"],[true,"fin"]]){
  const info=globalThis.buildDeliveryInfo({vehicle,tasks,deliveryCheck:dc,client:{name:"Cliente Teste"},employees:emps,company:{name:"OSC Group"},isFD,deliveredAt:"2026-12-02T12:00:00Z"});
  const r=await globalThis.generateDeliveryCheckPDF(info);
  __fs.writeFileSync(out+"-"+suf+".pdf",Buffer.from(await r.blob.arrayBuffer()));
 }
 console.log("ok",out+"-perf.pdf",out+"-fin.pdf");
}
async function fechadafd(){
 const out=(process.argv[2]||"fechadafd.pdf").replace(/\.pdf$/,"");
 __ext('async function generateFinishingClosedPDF(','generateFinishingClosedPDF');
 const company={name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"};
 const h={id:"h9",division:"finishing",os_number:31,delivered_at:"2026-11-28T15:00:00Z",total_value:3700,discount_note:"Cortesia no polimento",os_discount_pct:0};
 const snap=[{id:"a",label:"Pintura de capô",hours:1,ratePerHour:2200,category:"Pintura",done:true,materials:[]},{id:"b",label:"Polimento técnico completo",hours:1,ratePerHour:1500,category:"Acabamento / Finalização",done:true,materials:[]},{id:"c",label:"Conferir carroceria",hours:0,category:"Acabamento / Finalização",done:true,materials:[]}];
 await globalThis.generateFinishingClosedPDF({h,vehicle:{id:"v",model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo",osNumber:174,notes:"nota da OS atual (não deve aparecer)"},client:{name:"Cliente Teste",phone:"21999999999"},company,defaultRate:420,tasks:snap,payments:[{osHistoryId:"h9",amount:3700,method:"pix",paidAt:"2026-11-28"}]});
 require("fs").renameSync("fd-031-EDU2J19.pdf",out+".pdf");
 console.log("ok",out+".pdf");
}
async function total(){
 const out=(process.argv[2]||"total.pdf").replace(/\.pdf$/,"");
 __ext('function histOsCalc(','histOsCalc');
 __ext('async function generateHistoryTotalPDF(','generateHistoryTotalPDF');
 globalThis.importFinal=importFinal; globalThis.taskCost=taskCost; globalThis.isInternalTask=isInternalTask;
 const company={name:"OSC Group",address:"Estrada da Ilha, 2706 - Galpão 04, Guaratiba",phone:"21966816241",document:"23783927000140"};
 const vehicle={id:"v",model:"Dodge Challenger SRT8",plate:"EDU2J19",year:2010,color:"Amarelo"};
 const client={name:"Cliente Teste",phone:"21999999999"};
 // Onmotor importada (desconto por tarefa), Performance com desconto pós-fechamento e % de MO, Finishing, garantia
 const h1={id:"h1",legacy_source:"onmotor",legacy_number:"438",division:"performance",entered_at:"2026-05-04T18:01:00Z",delivered_at:"2026-06-02T17:09:00Z",os_discount_pct:0,
  tasks_snapshot:[{label:"Correção do chicote do eletroventilador",hours:1,ratePerHour:570,rateType:"qty",category:"Elétrica",materials:[]},{label:"Substituição do carburador pelo Demon",hours:1,ratePerHour:700,discount:70,rateType:"qty",category:"Alimentação",materials:[{name:"Abraçadeira inox 8x12",brand:"Wurth",qty:1,cost:2.98,markup:0}]}],
  total_value:1202.98};
 const h2={id:"h2",os_number:120,division:"performance",entered_at:"2026-07-01T12:00:00Z",delivered_at:"2026-07-20T12:00:00Z",os_discount_pct:10,discount_note:"Cortesia combinada na entrega",
  tasks_snapshot:[{label:"Troca de óleo e filtros",hours:1.5,ratePerHour:300,category:"Manutenção",materials:[{name:"Óleo 5W30",brand:"Motul",qty:7,cost:60,markup:50},{name:"Filtro de óleo",qty:1,cost:80,markup:50}]},{label:"Revisão elétrica",hours:2,ratePerHour:420,category:"Elétrica",materials:[]},{label:"Reaperto do coletor",hours:2,warranty:true,materials:[]},{label:"Conferir",hours:0,internal:true,materials:[]}],
  tows:[{origin:"Barra",destination:"Oficina",value:350}],fuel_cost:120,import_parts:[{name:"Prisioneiros ARP",amount:419.99,rate:5,taxPct:60}],total_value:0};
 h2.total_value=Math.round((histOsCalc(h2,420).calc-300)*100)/100; // desconto de R$ 300 depois do fechamento
 const h3={id:"h3",os_number:31,division:"finishing",entered_at:"2026-08-01T12:00:00Z",delivered_at:"2026-09-10T12:00:00Z",os_discount_pct:0,
  tasks_snapshot:[{label:"Pintura de capô",hours:1,ratePerHour:2200,category:"Pintura",materials:[]},{label:"Polimento técnico",hours:1,ratePerHour:1500,category:"Acabamento / Finalização",materials:[]}],total_value:3700};
 const pays=[{osHistoryId:"h1",amount:1202.98,method:"pix",paidAt:"2026-06-02"},{osHistoryId:"h2",amount:1000,method:"dinheiro",paidAt:"2026-07-20",note:"sinal"},{osHistoryId:"h3",amount:3700,method:"pix",paidAt:"2026-09-10"},{osHistoryId:"hx",amount:999,method:"pix",paidAt:"2026-09-10"}];
 const exp=[h1,h2,h3].reduce((s,h)=>s+h.total_value,0);
 const fs=require("fs"), before=new Set(fs.readdirSync("."));
 const grab=n=>{ const f=fs.readdirSync(".").find(x=>x.startsWith("resumo-")&&!before.has(x)); fs.renameSync(f,n); before.add(n); };
 await globalThis.generateHistoryTotalPDF({hs:[h3,h1,h2],vehicle,client,company,defaultRate:420,payments:pays}); grab(out+"-misto.pdf");
 const h4={...h3,id:"h4",os_number:40,entered_at:"2026-10-01T12:00:00Z",delivered_at:"2026-10-15T12:00:00Z",total_value:2000,discount_note:"",tasks_snapshot:[{label:"Retoque de para-choque",hours:1,ratePerHour:2200,category:"Pintura",materials:[]}]};
 await globalThis.generateHistoryTotalPDF({hs:[h3,h4],vehicle,client,company,defaultRate:420,payments:pays}); grab(out+"-fin.pdf");
 console.log("total esperado misto:",exp.toFixed(2),"(saldo",(exp-1202.98-1000-3700).toFixed(2)+")","| fin: 5700.00 (ajuste -200 na FD-040)");
}
(process.argv[3]==="total"?total():process.argv[3]==="fechadafd"?fechadafd():process.argv[3]==="entrega"?entrega():process.argv[3]==="financeiro"?financeiro():process.argv[3]==="os"?osComum():process.argv[3]==="orcamento"?orcamento():process.argv[3]==="parcial"?parcial():process.argv[3]==="extrato"?extrato():tests()).catch(e=>{console.error(e);process.exit(1)});
