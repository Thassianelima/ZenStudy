// --- 1. CONFIGURAÇÃO DE USUÁRIO E SEGURANÇA ---
function carregarNomeUsuario() {
    const nomeDoBanco = localStorage.getItem("nomeUsuarioZen");
    const labelNome = document.getElementById('displayNomeUser');
    const labelNomeDinamico = document.getElementById('nomeDinamico');

    if (nomeDoBanco) {
        if (labelNome) labelNome.innerText = nomeDoBanco;
        if (labelNomeDinamico) labelNomeDinamico.innerText = nomeDoBanco;
    } else {
        if (!window.location.pathname.includes("login.html")) {
            window.location.href = "login.html";
        }
    }
}

function trocarUsuario() {
    if (confirm("Deseja realmente sair e trocar de usuário?")) {
        localStorage.removeItem("nomeUsuarioZen");
        window.location.href = "login.html";
    }
}

// --- 2. BANCO DE DADOS E VARIÁVEIS ---
let db = JSON.parse(localStorage.getItem("ZenStudy_Pro_Final_V12")) || [];
let atualId = null;
let abaAtiva = 'texto';
let filtroAtivo = 'ativos';
let timerInterval = null;

const frasesMotivacionais = [
    "O sucesso é a soma de pequenos esforços repetidos.",
    "A disciplina é a ponte entre metas e realizações.",
    "Não pare até se orgulhar de você mesma.",
    "Estudar hoje é conquistar liberdade amanhã."
];

// --- 3. INICIALIZAÇÃO ---
document.addEventListener('DOMContentLoaded', () => {
    carregarNomeUsuario();
    initApp();
});

function initApp() {
    if(document.getElementById('btnCriar')) document.getElementById('btnCriar').onclick = criarCaderno;
    if(document.getElementById('btnHomeMaster')) document.getElementById('btnHomeMaster').onclick = voltarHome;
    if(document.getElementById('btnPlay')) document.getElementById('btnPlay').onclick = iniciarCronometro;
    if(document.getElementById('btnPause')) document.getElementById('btnPause').onclick = pausarCronometro;
    if(document.getElementById('btnCheck')) document.getElementById('btnCheck').onclick = concluirCaderno;
    if(document.getElementById('btnPDF')) document.getElementById('btnPDF').onclick = gerarPDF;

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.onclick = () => {
            filtroAtivo = btn.dataset.filter;
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderizarLista();
        };
    });

    document.querySelectorAll('.tab-btn').forEach(aba => {
        aba.onclick = () => trocarAba(aba.dataset.aba);
    });

    if(document.getElementById('btnEmoji')) document.getElementById('btnEmoji').onclick = () => document.getElementById('modalEmoji').style.display='block';
    if(document.querySelector('.close')) document.querySelector('.close').onclick = () => document.getElementById('modalEmoji').style.display='none';
    if(document.getElementById('btnImg')) document.getElementById('btnImg').onclick = () => document.getElementById('fileHidden').click();
    if(document.getElementById('fileHidden')) document.getElementById('fileHidden').onchange = inserirImagem;
    if(document.getElementById('editor')) document.getElementById('editor').oninput = salvarAutomatico;

    renderizarLista();
    atualizarEstatisticas();
    mudarFraseHome();
    carregarEmojis();
}

// --- 4. LÓGICA DE PRAZOS E CORES ---
function calcularStatusPrazo(dataPrazo) {
    if (!dataPrazo) return { label: "Sem Prazo", cor: "#8e44ad", classe: "status-livre" };

    const hoje = new Date();
    hoje.setHours(0,0,0,0);
    const prazo = new Date(dataPrazo);
    prazo.setHours(0,0,0,0);
    
    const diffTempo = prazo - hoje;
    const diffDias = Math.ceil(diffTempo / (1000 * 60 * 60 * 24));

    if (diffDias < 0) {
        return { label: "⚠️ ATRASADO", cor: "#ff4d4d", classe: "status-atrasado" };
    } else if (diffDias <= 2) {
        return { label: "⏳ PENDENTE (Urgente)", cor: "#ffcc00", classe: "status-pendente" };
    } else {
        return { label: "✅ NO PRAZO", cor: "#2ecc71", classe: "status-ok" };
    }
}

// --- 5. FUNÇÕES DO CADERNO ---
function criarCaderno() {
    const titulo = document.getElementById('tituloInput').value.trim();
    const prazo = document.getElementById('prazoInput').value;
    if(!titulo) return;

    const novo = {
        id: Date.now(),
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        titulo: titulo,
        icone: document.getElementById('iconeInput').value,
        prioridade: document.getElementById('prioridadeInput').value,
        prazo: prazo,
        status: 'ativos',
        segundos: 0,
        aba: 'texto',
        conteudos: { texto: '', resumo: '', ideias: '', links: '' }
    };

    db.push(novo);
    document.getElementById('tituloInput').value = '';
    persistirDados();
    renderizarLista();
}

function renderizarLista() {
    const lista = document.getElementById('listaCadernos');
    if(!lista) return;
    lista.innerHTML = '';

    db.filter(c => c.status === filtroAtivo).forEach(c => {
        const info = calcularStatusPrazo(c.prazo);
        const li = document.createElement('li');
        li.className = 'caderno-item';
        li.style.borderLeft = `5px solid ${info.cor}`; // Cor na borda da lista
        
        li.innerHTML = `
            <div style="width:100%">
                <div style="display:flex; justify-content:space-between;">
                    <b>${c.icone} ${c.titulo}</b>
                    <button onclick="event.stopPropagation(); excluirCaderno(${c.id})" style="border:none; background:none; cursor:pointer;">🗑️</button>
                </div>
                <div style="font-size: 10px; margin-top: 5px; color: #666;">
                    📅 Criado: ${c.dataCriacao}<br>
                    <b style="color:${info.cor}">${info.label}</b>
                </div>
            </div>
        `;
        li.onclick = () => abrirCaderno(c.id);
        lista.appendChild(li);
    });
    atualizarProgresso();
}

function abrirCaderno(id) {
    if(timerInterval) pausarCronometro();
    atualId = id;
    const c = db.find(x => x.id === id);
    
    document.getElementById('viewHome').style.display = 'none';
    document.getElementById('viewEditor').style.display = 'flex';
    document.getElementById('displayTitulo').innerText = c.titulo;
    document.getElementById('displayIcone').innerText = c.icone;
    
    // Atualizar cabeçalho com cor e aviso
    const info = calcularStatusPrazo(c.prazo);
    const badge = document.getElementById('prazoStatus');
    badge.innerText = `${info.label} | Criado em: ${c.dataCriacao}`;
    badge.style.backgroundColor = info.cor;
    badge.style.color = info.cor === "#ffcc00" ? "black" : "white";

    abaAtiva = c.aba || 'texto';
    document.getElementById('editor').innerHTML = c.conteudos[abaAtiva] || "";
    
    atualizarUIAbas();
    atualizarRelogio(c.segundos);
}

// --- 6. TIMER COM RETORNO AO FOCO ---
function iniciarCronometro() {
    if(timerInterval) return;
    const c = db.find(x => x.id === atualId);
    if(!c) return;

    // NOVIDADE: Se der play em concluído, ele volta a ser ativo
    if (c.status === 'concluidos') {
        c.status = 'ativos';
        persistirDados();
        alert("O caderno voltou para 'Em Foco'! 🚀");
    }

    document.getElementById('btnPlay').style.display = 'none';
    document.getElementById('btnPause').style.display = 'inline-block';

    timerInterval = setInterval(() => {
        c.segundos++;
        atualizarRelogio(c.segundos);
    }, 1000);
}

// --- 7. OUTRAS FUNÇÕES ---
function concluirCaderno() {
    const c = db.find(x => x.id === atualId);
    if(!c) return;
    c.status = 'concluidos';
    if(document.getElementById('audioSuccess')) document.getElementById('audioSuccess').play();
    pausarCronometro();
    voltarHome();
}

function voltarHome() {
    salvarAutomatico();
    pausarCronometro();
    atualId = null;
    document.getElementById('viewEditor').style.display = 'none';
    document.getElementById('viewHome').style.display = 'flex';
    renderizarLista();
    atualizarEstatisticas();
}

function pausarCronometro() {
    clearInterval(timerInterval);
    timerInterval = null;
    if(document.getElementById('btnPlay')) document.getElementById('btnPlay').style.display = 'inline-block';
    if(document.getElementById('btnPause')) document.getElementById('btnPause').style.display = 'none';
    persistirDados();
}

function atualizarRelogio(s) {
    const display = document.getElementById('timerDisplay');
    if(display) display.innerText = converterSegundos(s);
}

function converterSegundos(s) {
    const h = Math.floor(s/3600).toString().padStart(2,'0');
    const m = Math.floor((s%3600)/60).toString().padStart(2,'0');
    const sec = (s%60).toString().padStart(2,'0');
    return `${h}:${m}:${sec}`;
}

function persistirDados() {
    localStorage.setItem("ZenStudy_Pro_Final_V12", JSON.stringify(db));
    atualizarEstatisticas();
}

function salvarAutomatico() {
    if(!atualId) return;
    const c = db.find(x => x.id === atualId);
    c.conteudos[abaAtiva] = document.getElementById('editor').innerHTML;
    localStorage.setItem("ZenStudy_Pro_Final_V12", JSON.stringify(db));
}

function cmd(c, v = null) {
    document.execCommand(c, false, v);
    document.getElementById('editor').focus();
}

function carregarEmojis() {
    const emojis = ["✨","📖","💡","🧠","🚀","🎨","💻","🌟","🌙","✅"];
    const grid = document.getElementById('emojiGrid');
    if(!grid) return;
    grid.innerHTML = '';
    emojis.forEach(e => {
        const s = document.createElement('span'); 
        s.innerText = e;
        s.onclick = () => { cmd('insertText', e); document.getElementById('modalEmoji').style.display='none'; };
        grid.appendChild(s);
    });
}

function inserirImagem(e) {
    if (e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = (ev) => {
            const imgHtml = `<div style="text-align:center;"><img src="${ev.target.result}" style="max-width:90%; border-radius:10px;"></div><br>`;
            cmd('insertHTML', imgHtml);
        };
        reader.readAsDataURL(e.target.files[0]);
    }
}

function trocarAba(nova) {
    if(!atualId) return;
    const c = db.find(x => x.id === atualId);
    c.conteudos[abaAtiva] = document.getElementById('editor').innerHTML;
    abaAtiva = nova;
    document.getElementById('editor').innerHTML = c.conteudos[nova] || "";
    atualizarUIAbas();
}

function atualizarUIAbas() {
    document.querySelectorAll('.tab-btn').forEach(a => a.classList.toggle('active', a.dataset.aba === abaAtiva));
}

function atualizarEstatisticas() {
    const totalSegundos = db.reduce((acc, x) => acc + x.segundos, 0);
    if(document.getElementById('statTotal')) document.getElementById('statTotal').innerText = db.filter(x => x.status === 'ativos').length;
    if(document.getElementById('statHoras')) document.getElementById('statHoras').innerText = converterSegundos(totalSegundos);
}

function atualizarProgresso() {
    const total = db.length;
    const concluidos = db.filter(x => x.status === 'concluidos').length;
    const perc = total ? Math.round((concluidos / total) * 100) : 0;
    if(document.getElementById('barraProgresso')) document.getElementById('barraProgresso').style.width = perc + '%';
    if(document.getElementById('porcentagemTexto')) document.getElementById('porcentagemTexto').innerText = perc + '%';
}

function mudarFraseHome() {
    const msg = frasesMotivacionais[Math.floor(Math.random() * frasesMotivacionais.length)];
    if(document.getElementById('sugestaoTexto')) document.getElementById('sugestaoTexto').innerText = `"${msg}"`;
}

function excluirCaderno(id) {
    if(confirm("Apagar permanentemente?")) {
        db = db.filter(x => x.id !== id);
        if(atualId === id) voltarHome();
        persistirDados();
        renderizarLista();
    }
}

function gerarPDF() {
    const el = document.getElementById('editor');
    const c = db.find(x => x.id === atualId);
    if(!el || !c) return;
    html2pdf().from(el).set({ margin: 15, filename: `${c.titulo}.pdf` }).save();
}

// --- FUNÇÃO DE RENDERIZAÇÃO DA LISTA (BARRA LATERAL) ---
function renderizarLista() {
    const lista = document.getElementById('listaCadernos');
    if(!lista) return;
    lista.innerHTML = '';

    db.filter(c => c.status === filtroAtivo).forEach(c => {
        const info = calcularStatusPrazo(c.prazo);
        const li = document.createElement('li');
        li.className = 'caderno-item';
        
        // Estilização da borda lateral conforme o prazo
        li.style.borderLeft = `6px solid ${info.cor}`; 
        
        // Formatação da data de entrega para exibir na lista
        const dataEntregaFormatada = c.prazo ? new Date(c.prazo).toLocaleDateString('pt-BR') : "Sem data";

        li.innerHTML = `
            <div style="width:100%">
                <div style="display:flex; justify-content:space-between; align-items: center;">
                    <b style="font-size: 14px;">${c.icone} ${c.titulo}</b>
                    <button onclick="event.stopPropagation(); excluirCaderno(${c.id})" style="border:none; background:none; cursor:pointer; font-size: 16px;">🗑️</button>
                </div>
                <div style="font-size: 11px; margin-top: 5px; color: #555; line-height: 1.4;">
                    <span>📅 Criado em: ${c.dataCriacao}</span><br>
                    <span style="color: ${info.cor}; font-weight: bold;">🏁 Entrega: ${dataEntregaFormatada}</span><br>
                    <span style="background: ${info.cor}; color: ${info.cor === "#ffcc00" ? "black" : "white"}; padding: 2px 6px; border-radius: 4px; font-size: 9px; display: inline-block; margin-top: 3px;">
                        ${info.label}
                    </span>
                </div>
            </div>
        `;
        li.onclick = () => abrirCaderno(c.id);
        lista.appendChild(li);
    });
    atualizarProgresso();
}

// --- FUNÇÃO DE ABRIR O CADERNO (CABEÇALHO DO EDITOR) ---
function abrirCaderno(id) {
    if(timerInterval) pausarCronometro();
    atualId = id;
    const c = db.find(x => x.id === id);
    
    document.getElementById('viewHome').style.display = 'none';
    document.getElementById('viewEditor').style.display = 'flex';
    document.getElementById('displayTitulo').innerText = c.titulo;
    document.getElementById('displayIcone').innerText = c.icone;
    
    // ATUALIZAÇÃO DO BLOCO DE PRAZO NO CABEÇALHO
    const info = calcularStatusPrazo(c.prazo);
    const badge = document.getElementById('prazoStatus');
    const dataEntrega = c.prazo ? new Date(c.prazo).toLocaleDateString('pt-BR') : "Não definida";

    if(badge) {
        badge.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                <span style="font-weight: bold;">${info.label}</span>
                <span style="font-size: 0.85em;">Prazo Limite: ${dataEntrega}</span>
                <span style="font-size: 0.75em; opacity: 0.9;">Iniciado em: ${c.dataCriacao}</span>
            </div>
        `;
        badge.style.backgroundColor = info.cor;
        badge.style.color = info.cor === "#ffcc00" ? "black" : "white";
        badge.style.padding = "10px 20px";
        badge.style.borderRadius = "12px";
        badge.style.boxShadow = `0 4px 10px ${info.cor}44`;
    }

    abaAtiva = c.aba || 'texto';
    document.getElementById('editor').innerHTML = c.conteudos[abaAtiva] || "";
    
    atualizarUIAbas();
    atualizarRelogio(c.segundos);
}

// --- LÓGICA DE TEMAS COM PERSISTÊNCIA ---
function mudarTema(tema) {
    // 1. Remove classes antigas para não dar conflito
    document.body.classList.remove('theme-soft', 'theme-dark', 'theme-cosmic');
    
    // 2. Adiciona o novo tema
    document.body.classList.add(tema);
    
    // 3. Salva a preferência para não perder ao recarregar
    localStorage.setItem("ZenStudy_Tema", tema);
    
    console.log("Tema alterado para: " + tema); // Para teste no console
}

// Adicione esta linha dentro do seu 'document.addEventListener(DOMContentLoaded)' 
// para que o tema salvo seja carregado automaticamente:
const temaSalvo = localStorage.getItem("ZenStudy_Tema") || 'theme-soft';
mudarTema(temaSalvo);

// --- 1. VARIÁVEIS GLOBAIS DE ESTADO ---
let pomoInterval = null;
let pomoTime = parseInt(localStorage.getItem("pomoTimeRestante")) || (40 * 60);
let isFoco = localStorage.getItem("pomoStatus") !== "pausa";
let estrelas = parseInt(localStorage.getItem("zenStars")) || 0;

// --- 2. SINCRONIZAÇÃO AO CARREGAR ---
document.addEventListener('DOMContentLoaded', () => {
    // Sincroniza visual das estrelas
    const starLabel = document.getElementById('starCount');
    if(starLabel) starLabel.innerText = estrelas;

    // Aplica a cor correta dependendo se era foco ou pausa antes do F5
    aplicarTemaVisualPomo();
    updatePomoDisplay();
});

// --- 3. FUNÇÕES DO POMODORO ---

function aplicarTemaVisualPomo() {
    const display = document.getElementById('pomoDisplay');
    const label = document.getElementById('pomoStatusLabel');
    
    if (isFoco) {
        if(label) label.innerText = "MODO FOCO";
        if(label) label.style.color = "#a29bfe";
        if(display) {
            display.style.background = "linear-gradient(to bottom, #fff, #a29bfe)";
            display.style.filter = "drop-shadow(0 0 15px rgba(108, 92, 231, 0.4))";
        }
    } else {
        if(label) label.innerText = "MODO PAUSA";
        if(label) label.style.color = "#ff7675";
        if(display) {
            display.style.background = "linear-gradient(to bottom, #fff, #ff7675)";
            display.style.filter = "drop-shadow(0 0 15px rgba(255, 118, 117, 0.4))";
        }
    }
    
    // Forçar renderização do gradiente no texto
    if(display) {
        display.style.webkitBackgroundClip = "text";
        display.style.webkitTextFillColor = "transparent";
    }
}

function updatePomoDisplay() {
    const m = Math.floor(pomoTime / 60).toString().padStart(2, '0');
    const s = (pomoTime % 60).toString().padStart(2, '0');
    const display = document.getElementById('pomoDisplay');
    
    if(display) display.innerText = `${m}:${s}`;
    
    // Salva estado no LocalStorage
    localStorage.setItem("pomoTimeRestante", pomoTime);
    localStorage.setItem("pomoStatus", isFoco ? "foco" : "pausa");
}

function togglePomo() {
    const btn = document.getElementById('btnPomoMain');
    if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
        if(btn) btn.innerText = "CONTINUAR";
    } else {
        if(btn) btn.innerText = "PAUSAR";
        pomoInterval = setInterval(() => {
            if (pomoTime > 0) {
                pomoTime--;
                updatePomoDisplay();
            } else {
                finalizarCicloPomo();
            }
        }, 1000);
    }
}

function finalizarCicloPomo() {
    clearInterval(pomoInterval);
    pomoInterval = null;
    
    const som = document.getElementById('audioSuccess');
    if(som) som.play();

    if (isFoco) {
        // Sucesso no Ciclo de Foco
        estrelas++;
        localStorage.setItem("zenStars", estrelas);
        if(document.getElementById('starCount')) document.getElementById('starCount').innerText = estrelas;
        if(typeof confetti === 'function') confetti({ particleCount: 150, spread: 70 });

        isFoco = false;
        pomoTime = 10 * 60; // Inicia 10min de pausa
    } else {
        // Fim da Pausa
        isFoco = true;
        pomoTime = 40 * 60; // Volta para 40min de foco
    }

    aplicarTemaVisualPomo();
    updatePomoDisplay();
    
    const btn = document.getElementById('btnPomoMain');
    if(btn) btn.innerText = "INICIAR";
}

function resetPomo() {
    if(confirm("Deseja reiniciar este ciclo?")) {
        clearInterval(pomoInterval);
        pomoInterval = null;
        isFoco = true;
        pomoTime = 40 * 60;
        
        aplicarTemaVisualPomo();
        updatePomoDisplay();
        
        const btn = document.getElementById('btnPomoMain');
        if(btn) btn.innerText = "INICIAR CICLO";
    }
}

// --- 4. FUNÇÕES DE RÁDIO YOUTUBE ---
function loadYoutube() {
    const url = document.getElementById('ytUrl').value;
    const player = document.getElementById('ytPlayer');
    let id = url.includes("v=") ? url.split("v=")[1].split("&")[0] : url.split("/").pop();
    if(id && player) {
        player.src = `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&enablejsapi=1`;
        document.getElementById('unmuteOverlay').style.display = "block";
    }
}

function unmuteVideo() {
    const player = document.getElementById('ytPlayer');
    if(player) {
        player.src = player.src.replace("mute=1", "mute=0");
        document.getElementById('unmuteOverlay').style.display = "none";
    }
}