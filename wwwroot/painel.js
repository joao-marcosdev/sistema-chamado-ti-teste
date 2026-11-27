const icones = {
  menu: "M4 6h16M4 12h16M4 18h16", search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0a8 8 0 0 1 16 0",
  plus: "M12 5v14M5 12h14", chart: "M2 17l6-7 4 4 8-9M3 22l6-7 4 4 9-10",
  bars: "M4 20v-5M10 20V9M16 20V3", users: "M3 6h18M5 11h14M8 16h8M11 20h2",
  headset: "M4 14v-3a8 8 0 0116 0v6a4 4 0 01-4 4h-3M4 11h3v7H4zM17 11h3v7h-3z",
  help: "M3 19l1-4a8 8 0 1113 3c-3 2-6 2-9 1l-5 2z",
  ticket: "M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4zM13 7v2m0 2v2m0 2v2",
  clock: "M21 12a9 9 0 11-18 0a9 9 0 0118 0M12 6v6l4 2",
  alert: "M12 3L2 20h20zM12 9v5m0 2v1", check: "M21 11a9 9 0 11-5-7M8 11l4 4 9-10",
  box: "M3 6l9-4 9 4v12l-9 4-9-4zM3 6l9 5 9-5M12 11v11",
  layers: "M2 8l10-5 10 5-10 5zM3 13l9 5 9-5M3 17l9 5 9-5"
};
function svgNo(tag, atributos) {
  const no = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(atributos)) no.setAttribute(k, v);
  return no;
}
function icone(nome) {
  const svg = svgNo("svg", {viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.6",
    "stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
  svg.append(svgNo("path", {d:icones[nome]}));
  return svg;
}
document.querySelectorAll("[data-icon]").forEach(n => n.replaceWith(icone(n.dataset.icon)));

const definicoes = [
  ["Ativos","ticket"], ["Resolvidos","check"], ["Total","box"],
  ["Abertos","layers"], ["Em atendimento","clock"], ["Prioridade alta","alert"]
];
const cartoes = definicoes.map(([nome, simbolo]) => {
  const card = elemento("div", "", "kpi");
  const selo = elemento("span", "", "selo");
  selo.append(icone(simbolo));
  const texto = elemento("span", "", "kpitext");
  const numero = elemento("b", "—");
  texto.append(numero, elemento("small", nome));
  card.append(selo, texto);
  el("indicadores").append(card);
  return numero;
});

const diasDaSemana = new Intl.DateTimeFormat("pt-BR", {weekday:"short"});
function ultimosDias() {
  const hoje = new Date();
  return Array.from({length:7}, (_,i) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()-6+i));
}

// A prévia existe somente na memória e nunca entra na fila nem no banco.
function dadosDeExemplo(dias) {
  const totais = [5, 8, 6, 10, 5, 8, 7];
  const minutos = [6, 24, 9, 36, 8, 24, 12];
  let id = 0;
  return dias.flatMap((dia, d) => Array.from({length:totais[d]}, () => {
    id++;
    const status = ["Aberto","Em atendimento","Resolvido","Resolvido","Em atendimento","Aberto","Resolvido"][id%7];
    const inicio = new Date(dia);
    inicio.setHours(8, id%60);
    return {status, prioridade:["Alta","Média","Média","Baixa","Baixa","Baixa"][id%6],
      tecnico: status === "Aberto" ? "" : "Suporte", criadoEm:inicio.toISOString(),
      primeiraResposta:status === "Aberto" ? null : new Date(+inicio+minutos[d]*60000).toISOString()};
  }));
}

function grafico(id, largura, altura, descricao) {
  const svg = svgNo("svg",{viewBox:`0 0 ${largura} ${altura}`,role:"img","aria-label":descricao});
  el(id).replaceChildren(svg);
  return svg;
}
function textoSvg(svg,x,y,valor,atributos={}) {
  const t = svgNo("text",{x,y,...atributos});
  t.textContent=valor;
  svg.append(t);
}
function escala(maximo) {
  const unidade = 10 ** Math.floor(Math.log10(Math.max(maximo/4,1)));
  return Math.max(1,Math.ceil(maximo/(4*unidade)))*unidade;
}
function barras(valores, nomes) {
  const svg = grafico("barras",400,187,nomes.map((n,i)=>n+": "+valores[i]).join(", "));
  const passo = escala(Math.max(...valores)), base=142, h=110;
  for (let i=0;i<=4;i++) textoSvg(svg,25,base-i*h/4+3,i*passo,{"text-anchor":"end"});
  valores.forEach((v,i)=>{
    const x=49+i*59, y=base-v/(4*passo)*h;
    svg.append(svgNo("line",{x1:x-18,x2:x-18,y1:29,y2:base+5,class:"gridline"}));
    if (v) svg.append(svgNo("rect",{x:x-6,y,width:35,height:base-y,rx:3,fill:i===0?"#b02932":"#814548"}));
    textoSvg(svg,x+11,y+(base-y>18?14:-5),v,{class:"barvalue","text-anchor":"middle"});
    textoSvg(svg,x+12,base+15,nomes[i],{transform:`rotate(-44 ${x+12} ${base+15})`,"text-anchor":"end"});
  });
}
function curva(dados,dias) {
  const medias=dias.map(dia=>{
    const amostras=dados.filter(c=>c.primeiraResposta && new Date(c.primeiraResposta).toDateString()===dia.toDateString());
    return amostras.length ? amostras.reduce((s,c)=>s+(Date.parse(c.primeiraResposta)-Date.parse(c.criadoEm))/60000,0)/amostras.length : null;
  });
  const labels=dias.map(d=>diasDaSemana.format(d).replace(".",""));
  const svg=grafico("linha",400,140,labels.map((l,i)=>l+": "+(medias[i]===null?"sem atendimento":medias[i].toFixed(1)+" minutos")).join(", "));
  const passo=escala(Math.max(0,...medias.filter(x=>x!==null)));
  for (let i=0;i<=4;i++) textoSvg(svg,30,108-i*20+3,i*passo,{"text-anchor":"end"});
  let anterior=null;
  medias.forEach((v,i)=>{
    const x=40+i*56;
    svg.append(svgNo("line",{x1:x,x2:x,y1:23,y2:111,class:"gridline"}));
    textoSvg(svg,x,126,labels[i],{"text-anchor":"middle"});
    if(v===null){anterior=null;return;}
    const y=108-(v/(passo*4))*80;
    if(anterior){
      const meio=(anterior.x+x)/2;
      svg.append(svgNo("path",{d:`M${anterior.x} ${anterior.y} C${meio} ${anterior.y},${meio} ${y},${x} ${y}`,fill:"none",stroke:"#f47270","stroke-width":2.5}));
    }
    svg.append(svgNo("circle",{cx:x,cy:y,r:2.2,fill:"#f47270"}));
    anterior={x,y};
  });
  if(medias.every(x=>x===null)) textoSvg(svg,211,67,"Aguardando primeiro atendimento",{"text-anchor":"middle",class:"annotation"});
}

const coresPizza=["#921d27","#d06b6d","#e0d5d5"];
function pizza(id, valores, rotulos) {
  const total=valores.reduce((a,b)=>a+b,0);
  const caixa=el(id), svg=svgNo("svg",{viewBox:"0 0 180 160",role:"img","aria-label":rotulos.map((l,i)=>l+": "+valores[i]).join(", ")});
  let angulo=-Math.PI/2;
  if (!total) svg.append(svgNo("circle",{cx:90,cy:79,r:56,fill:"#222934"}));
  valores.forEach((v,i)=>{
    if (!v) return;
    if (v===total) {svg.append(svgNo("circle",{cx:90,cy:79,r:56,fill:coresPizza[i]}));return;}
    const fim=angulo+2*Math.PI*v/total, meio=(angulo+fim)/2;
    const raio= i===1 ? 64 : 54, cx=90+2*Math.cos(meio),cy=79+2*Math.sin(meio);
    const ponto=a=>`${cx+raio*Math.cos(a)} ${cy+raio*Math.sin(a)}`;
    svg.append(svgNo("path",{d:`M${cx} ${cy} L${ponto(angulo)} A${raio} ${raio} 0 ${v>total/2?1:0} 1 ${ponto(fim)} Z`,
      fill:coresPizza[i],stroke:"#aeb7c7","stroke-width":0.7}));
    angulo=fim;
  });
  const legenda=elemento("div","","legend");
  rotulos.forEach((l,i)=>{
    const item=elemento("span",l+" · "+valores[i]);
    item.style.setProperty("--dot",coresPizza[i]);
    legenda.append(item);
  });
  caixa.replaceChildren(svg,legenda);
}

function renderizarPainel(registros) {
  const dias=ultimosDias();
  const dados=registros.length ? registros : dadosDeExemplo(dias);
  el("fonte").textContent = registros.length ? "Dados da fila" : "Dados de exemplo";
  const n=(campo,valor)=>dados.filter(c=>c[campo]===valor).length;
  const abertos=n("status","Aberto"), emCurso=n("status","Em atendimento"), resolvidos=n("status","Resolvido");
  const altas=n("prioridade","Alta"), medias=n("prioridade","Média"), baixas=n("prioridade","Baixa");
  const ativos=abertos+emCurso;
  [ativos,resolvidos,dados.length,abertos,emCurso,altas].forEach((v,i)=>cartoes[i].textContent=v);
  barras([abertos,emCurso,resolvidos,altas,medias,baixas],["Abertos","Atend.","Resolvidos","Alta","Média","Baixa"]);
  curva(dados,dias);
  const hoje=dados.filter(c=>new Date(c.criadoEm).toDateString()===dias[6].toDateString());
  const percentual=hoje.length ? Math.round(100*hoje.filter(c=>c.status==="Resolvido").length/hoje.length) : 0;
  el("hoje").textContent=percentual+"%";
  el("progresso-hoje").value=percentual;
  const atribuidos=dados.filter(c=>c.status!=="Resolvido" && c.tecnico).length;
  el("atribuidos").textContent=atribuidos+" / "+ativos;
  el("progresso-fila").value=ativos ? atribuidos/ativos*100 : 0;
  pizza("pizza-atendimentos",[ativos,resolvidos],["Ativos","Resolvidos"]);
  pizza("pizza-situacao",[abertos,emCurso,resolvidos],["Abertos","Atend.","Resolvidos"]);
  pizza("pizza-prioridade",[altas,medias,baixas],["Alta","Média","Baixa"]);
  atualizarResumo();
}

const linksMenu=[...document.querySelectorAll("#lateral a")];
function rota() {
  return linksMenu.some(a=>a.hash===location.hash) ? location.hash.slice(1) : "painel";
}
function atualizarResumo() {
  const pagina=rota();
  const area = el("lista-dados");
  const cadastro = el("cadastro");
  const tipo = pagina === "tecnicos" ? "tecnico" : "cliente";
  cadastro.hidden = !["solicitantes", "tecnicos"].includes(pagina);
  area.replaceChildren();
  if (!cadastro.hidden) {
    cadastro.querySelector("button").textContent = tipo === "cliente" ? "Cadastrar cliente" : "Cadastrar técnico";
    for (const pessoa of pessoas.filter(p => p.tipo === tipo)) {
      const linha = elemento("div", "", "summary-row");
      const remover = elemento("button", "Remover");
      remover.setAttribute("aria-label", "Remover " + pessoa.nome);
      remover.onclick = async () => {
        if (!confirm("Remover " + pessoa.nome + " do cadastro ativo? O histórico dos chamados será preservado.")) return;
        remover.disabled = true;
        try {
          await api("/api/pessoas/" + pessoa.id, "DELETE");
          await carregar();
          el("aviso").textContent = "Cadastro removido.";
        } catch (e) { mostrarErro(e); remover.disabled = false; }
      };
      const campo = tipo === "cliente" ? "solicitante" : "tecnico";
      const total = fila.filter(c => c[campo].toLocaleUpperCase("pt-BR") === pessoa.nome.toLocaleUpperCase("pt-BR")).length;
      linha.append(elemento("b", pessoa.nome), elemento("span", total + (total === 1 ? " chamado" : " chamados")), remover);
      area.append(linha);
    }
  } else if (pagina === "historico-geral") {
    for (const evento of registros) {
      const linha = elemento("button", "", "item registro");
      linha.append(elemento("small", dataLocal.format(new Date(evento.registradoEm))),
        elemento("strong", "#" + evento.chamadoId + " · " + evento.titulo), elemento("span", evento.mensagem));
      linha.onclick = () => abrirDetalhes(evento.chamadoId).catch(mostrarErro);
      area.append(linha);
    }
  } else if (pagina === "relatorios") {
    for (const status of ["Aberto","Em atendimento","Resolvido"]) {
      const linha = elemento("div", "", "summary-row");
      linha.append(elemento("b", status), elemento("span", String(fila.filter(c => c.status === status).length)));
      area.append(linha);
    }
  }
  if (!area.children.length) area.append(elemento("p", "Ainda não há registros para exibir.", "empty"));
}

el("cadastro").onsubmit = async evento => {
  evento.preventDefault();
  const form = evento.currentTarget;
  const tipo = rota() === "tecnicos" ? "tecnico" : "cliente";
  const botao = form.querySelector("button");
  botao.disabled = true;
  form.querySelector(".erro").textContent = "";
  try {
    await api("/api/pessoas", "POST", {tipo, nome:form.elements.nome.value});
    form.reset();
    await carregar();
    el("aviso").textContent = "Cadastro salvo.";
  } catch (e) { form.querySelector(".erro").textContent = e.message; }
  finally { botao.disabled = false; }
};
const estreito=matchMedia("(max-width: 780px)");
function menuVisivel(sim) {
  document.body.classList.toggle("menu-aberto", sim);
  el("menu").setAttribute("aria-expanded",String(sim));
}
function navegar() {
  const pagina=rota();
  const link=linksMenu.find(a=>a.hash==="#"+pagina);
  const titulo=link.textContent.replace("›","").trim();
  el("pagina-titulo").textContent=titulo;
  for(const a of linksMenu) {
    if(a===link) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
  }
  el("cadastro").reset();
  el("cadastro").querySelector(".erro").textContent="";
  const listagem=["relatorios","solicitantes","tecnicos","historico-geral"].includes(pagina);
  const mostraFila=["chamados","em-atendimento","prioridade-alta","resolvidos"].includes(pagina);
  el("sec-fila").hidden=!mostraFila;
  el("dashboard").hidden=pagina!=="painel";
  el("sec-ajuda").hidden=pagina!=="ajuda";
  el("sec-lista").hidden=!listagem;
  el("titulo-lista").textContent=pagina==="relatorios" ? "Relatório por situação" : titulo;
  el("titulo-fila").textContent=pagina==="chamados" ? "Fila de chamados" : titulo;
  el("f-status").value=pagina==="em-atendimento" ? "Em atendimento" : pagina==="resolvidos" ? "Resolvido" : "";
  el("f-prioridade").value=pagina==="prioridade-alta" ? "Alta" : "";
  el("f-status").disabled=pagina==="em-atendimento" || pagina==="resolvidos";
  el("f-prioridade").disabled=pagina==="prioridade-alta";
  if(pagina!=="chamados") el("busca").value="";
  renderizar();
  atualizarResumo();
  if(estreito.matches) menuVisivel(false);
}
function buscar() {
  if(rota()!=="chamados") location.hash="chamados";
  renderizar();
}
el("pesquisa").onsubmit=e=>{ e.preventDefault(); buscar(); };
el("busca").oninput=buscar;
for (const id of ["f-status","f-prioridade"]) el(id).oninput=renderizar;
el("menu").onclick=()=>menuVisivel(!document.body.classList.contains("menu-aberto"));
document.addEventListener("keydown", e=>{if(e.key==="Escape" && estreito.matches) menuVisivel(false);});
linksMenu.forEach(link=>link.addEventListener("click",()=>{if(estreito.matches) menuVisivel(false);}));
estreito.addEventListener("change",()=>menuVisivel(!estreito.matches));
window.addEventListener("hashchange",navegar);
menuVisivel(!estreito.matches);
navegar();
carregar().catch(mostrarErro);
