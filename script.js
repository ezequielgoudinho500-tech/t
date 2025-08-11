// --- IMPORTAÇÕES DE AUTENTICAÇÃO ---
import { deslogarUsuario, observarEstadoAuth } from './firebase-auth.js';
import { salvarProgressoVisualizacao, buscarProgressoVisualizacao, removerProgressoVisualizacao } from './firebase-firestore.js';

// --- CHAVES DE API E CONSTANTES GLOBAIS ---
const OMDb_API_KEY = 'c1869d39';
const TMDb_API_KEY = '0315f5af7a93ea2b428ac961f1706c09';
const TMDb_BASE_IMG_URL = 'https://image.tmdb.org/t/p/w500';

// --- ELEMENTOS DO DOM ---
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const resultsArea = document.getElementById("results-area");
const mainPlayerContainer = document.getElementById("mainPlayerContainer");
const detailsModal = document.getElementById("detailsModal");
const detailsClose = document.getElementById("detailsClose");
const detailsContentContainer = document.getElementById("details-content-container");
const categoryItems = document.querySelectorAll('.category-item');
const logoContainer = document.querySelector('.logo-container');
const btnLogout = document.getElementById('btn-logout');
const logoutConfirmModal = document.getElementById('logoutConfirmModal');
const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');
const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
const sidebarToggle = document.getElementById('sidebar-toggle');
const sidebar = document.querySelector('.sidebar');
const overlay = document.querySelector('.sidebar-overlay');
const continueWatchingBtn = document.getElementById('continue-watching-btn');

// --- VARIÁVEIS DE ESTADO ---
let currentMedia = {};
let currentTMDbID = null;
let currentGenreId = null;
let currentPage = 1;
let currentUser = null;

// --- FUNÇÕES AUXILIARES ---
const showLoader = (element) => element.innerHTML = '<div class="loader"></div>';
const showMessage = (element, message) => element.innerHTML = `<p style="color: var(--text-secondary);">${message}</p>`;

// --- FUNÇÕES DE CONTROLE DE SCROLL (PARA MODAIS E SIDEBAR) ---
function disableScroll() {
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.width = '100%';
}

function enableScroll() {
    document.body.style.overflow = '';
    document.body.style.position = '';
    document.body.style.width = '';
}

// --- CONTROLE DE VISUALIZAÇÃO DA PÁGINA ---
const showHomepageView = () => {
    document.querySelectorAll('.carousel-section, .section-divider').forEach(el => el.style.display = 'block');
    document.querySelectorAll('.search-panel').forEach(el => el.style.display = 'flex');
    mainPlayerContainer.style.display = 'none';
    resultsArea.style.display = 'none';
    document.querySelector('.category-item.active')?.classList.remove('active');
    enableScroll();
};

const showGenreResultsView = () => {
    document.querySelectorAll('.carousel-section, .section-divider, #mainPlayerContainer').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.search-panel').forEach(el => el.style.display = 'flex');
    resultsArea.style.display = 'flex';
    resultsArea.style.alignItems = 'flex-start';
    enableScroll();
};

const showContinueWatchingView = () => {
    document.querySelectorAll('.carousel-section, .section-divider, #mainPlayerContainer').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.search-panel').forEach(el => el.style.display = 'none');
    resultsArea.style.display = 'flex';
    resultsArea.style.alignItems = 'flex-start';
    enableScroll();
};

// --- LÓGICA DE CATEGORIAS E GÊNEROS ---
const fetchByGenre = async (genreId, page = 1) => {
    showGenreResultsView();
    showLoader(resultsArea);
    currentGenreId = genreId;
    currentPage = page;

    try {
        const response = await axios.get(`https://api.themoviedb.org/3/discover/movie?api_key=${TMDb_API_KEY}&with_genres=${genreId}&language=pt-BR&page=${page}&sort_by=popularity.desc`);
        
        resultsArea.innerHTML = '';
        const genreNameElement = document.querySelector(`.category-item[data-genre-id="${genreId}"] span`);
        const genreName = genreNameElement ? genreNameElement.innerText.trim() : 'Categoria';
        
        const header = document.createElement('div');
        header.className = 'search-results-header';
        header.innerHTML = `<h2>${genreName}</h2>`;
        resultsArea.appendChild(header);

        if (response.data.results && response.data.results.length > 0) {
            const grid = document.createElement('div');
            grid.className = 'genre-grid';
            response.data.results.forEach(item => {
                const card = createMediaCard(item);
                card.addEventListener('click', () => openDetailsFromTMDb(item.id, 'movie'));
                grid.appendChild(card);
            });
            resultsArea.appendChild(grid);
            renderPaginationControls(response.data.page, response.data.total_pages);
        } else {
            showMessage(resultsArea, 'Nenhum título encontrado para esta categoria.');
        }
    } catch (error) {
        showMessage(resultsArea, 'Erro ao buscar títulos por categoria.');
    }
};

const renderPaginationControls = (page, totalPages) => {
    const controls = document.createElement('div');
    controls.id = 'pagination-controls';
    controls.innerHTML = `
        <button id="prev-page" ${page === 1 ? 'disabled' : ''}>Anterior</button>
        <span id="page-info">Página ${page} de ${totalPages}</span>
        <button id="next-page" ${page >= totalPages ? 'disabled' : ''}>Próxima</button>
    `;
    resultsArea.appendChild(controls);

    document.getElementById('prev-page')?.addEventListener('click', () => fetchByGenre(currentGenreId, currentPage - 1));
    document.getElementById('next-page')?.addEventListener('click', () => fetchByGenre(currentGenreId, currentPage + 1));
};

// --- LÓGICA DO CONTINUE WATCHING ---
const fetchContinueWatching = async () => {
    if (!currentUser) return;
    
    showContinueWatchingView();
    showLoader(resultsArea);
    
    try {
        const continueWatchingList = await buscarProgressoVisualizacao(currentUser.uid);
        
        resultsArea.innerHTML = '';
        const header = document.createElement('div');
        header.className = 'search-results-header';
        header.innerHTML = `<h2>Continue Assistindo</h2><button id="back-to-home-btn">Voltar à Home</button>`;
        resultsArea.appendChild(header);
        document.getElementById('back-to-home-btn').addEventListener('click', showHomepageView);
        
        if (continueWatchingList.length > 0) {
            const grid = document.createElement('div');
            grid.className = 'continue-watching-grid';
            
            continueWatchingList.forEach(item => {
                const card = createContinueWatchingCard(item);
                grid.appendChild(card);
            });
            
            resultsArea.appendChild(grid);
        } else {
            showMessage(resultsArea, 'Você não tem nenhum filme ou série em andamento.');
        }
    } catch (error) {
        showMessage(resultsArea, 'Erro ao carregar itens para continuar assistindo.');
    }
};

const createContinueWatchingCard = (item) => {
    const card = document.createElement("div");
    card.className = "continue-watching-card";
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    
    const progressBar = `<div class="progress-bar"><div class="progress-fill" style="width: ${item.progressPercent}%"></div></div>`;
    const episodeInfo = item.season && item.episode ? `<div class="episode-info">T${item.season}:E${item.episode}</div>` : '';
    const poster = item.poster && !item.poster.includes("N/A") ? item.poster : 'https://via.placeholder.com/280x420.png?text=Sem+Imagem';
    
    card.innerHTML = `
        <div class="continue-watching-poster">
            <img src="${poster}" alt="Pôster de ${item.title}" loading="lazy">
            <div class="continue-overlay">
                <i class="bi bi-play-circle-fill"></i>
                <span>${item.progressPercent}% assistido</span>
            </div>
        </div>
        <div class="continue-watching-info">
            <div class="continue-watching-title">${item.title}</div>
            ${episodeInfo}
            ${progressBar}
            <div class="continue-watching-actions">
                <button class="continue-btn" onclick="continuarAssistindo('${item.imdbId}', ${item.tmdbId || 'null'}, ${item.season || 'null'}, ${item.episode || 'null'}, ${item.currentTime})">
                    <i class="bi bi-play-fill"></i> Continuar
                </button>
                <button class="remove-btn" onclick="removerDaContinuacao('${item.imdbId}', ${item.season || 'null'}, ${item.episode || 'null'})">
                    <i class="bi bi-x-circle"></i>
                </button>
            </div>
        </div>
    `;
    
    return card;
};

// Função global para continuar assistindo
window.continuarAssistindo = (imdbId, tmdbId, season, episode, currentTime) => {
    if (season && episode) {
        // Para séries, reproduz o episódio específico
        playMedia(imdbId, tmdbId, season, episode, currentTime);
    } else {
        // Para filmes, reproduz o filme
        playMedia(imdbId, null, null, null, currentTime);
    }
};

// Função global para remover da continuação
window.removerDaContinuacao = async (imdbId, season, episode) => {
    if (!currentUser) return;
    
    await removerProgressoVisualizacao(currentUser.uid, imdbId, season, episode);
    fetchContinueWatching(); // Recarrega a lista
};

// --- LÓGICA DOS CARROSSEIS DA HOME ---
const initHomepage = () => {
    fetchAndDisplayReleases();
    fetchAndDisplayTrending();
    showHomepageView();
};

const fetchAndDisplayReleases = async () => {
    const container = document.getElementById('releases-carousel');
    try {
        const response = await axios.get(`https://api.themoviedb.org/3/movie/now_playing?api_key=${TMDb_API_KEY}&language=pt-BR&page=1`);
        renderCarousel(response.data.results, container);
    } catch (error) {
        showMessage(container, "Não foi possível carregar os lançamentos.");
    }
};

const fetchAndDisplayTrending = async () => {
    const container = document.getElementById('trending-carousel');
    try {
        const response = await axios.get(`https://api.themoviedb.org/3/trending/all/week?api_key=${TMDb_API_KEY}&language=pt-BR`);
        renderCarousel(response.data.results.slice(0, 10), container, true);
    } catch (error) {
        showMessage(container, "Não foi possível carregar o Top 10.");
    }
};

const renderCarousel = (items, container, isTrending = false) => {
    container.innerHTML = `<button class="carousel-btn prev" title="Anterior">&lt;</button><div class="movie-list"></div><button class="carousel-btn next" title="Próximo">&gt;</button>`;
    const movieList = container.querySelector('.movie-list');
    items.forEach((item, index) => {
        const card = createMediaCard(item, isTrending ? index + 1 : null);
        // First movie in carousel plays directly, others open details
        if (index === 0) {
            card.addEventListener('click', () => playFirstMovie(item.id, item.media_type));
        } else {
            card.addEventListener('click', () => openDetailsFromTMDb(item.id, item.media_type));
        }
        movieList.appendChild(card);
    });
    setupCarouselControls(container);
};

const setupCarouselControls = (carouselWrapper) => {
    const carousel = carouselWrapper.querySelector('.movie-list');
    const prevBtn = carouselWrapper.querySelector('.carousel-btn.prev');
    const nextBtn = carouselWrapper.querySelector('.carousel-btn.next');
    if (!carousel || !prevBtn || !nextBtn) return;

    let isDragging = false;
    let startPos = 0;
    let scrollLeft = 0;

    const updateButtons = () => {
        const currentScrollLeft = carousel.scrollLeft;
        const scrollWidth = carousel.scrollWidth;
        const clientWidth = carousel.clientWidth;

        if (scrollWidth <= clientWidth) {
            prevBtn.style.display = 'none';
            nextBtn.style.display = 'none';
            return;
        }
        prevBtn.style.display = 'flex';
        nextBtn.style.display = 'flex';
        prevBtn.disabled = currentScrollLeft < 10;
        nextBtn.disabled = currentScrollLeft + clientWidth >= scrollWidth - 10;
    };

    // Mouse events for desktop dragging
    carousel.addEventListener('mousedown', (e) => {
        isDragging = true;
        carousel.classList.add('touching'); // Reutilizando a classe para feedback visual
        startPos = e.clientX;
        scrollLeft = carousel.scrollLeft;
        carousel.style.cursor = 'grabbing';
    });

    carousel.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        e.preventDefault(); // Evita a seleção de texto ao arrastar
        const walk = (e.clientX - startPos) * 1.5; // Ajuste a sensibilidade
        carousel.scrollLeft = scrollLeft - walk;
    });

    carousel.addEventListener('mouseup', () => {
        isDragging = false;
        carousel.classList.remove('touching');
        carousel.style.cursor = '';
        updateButtons();
    });

    carousel.addEventListener('mouseleave', () => {
        isDragging = false;
        carousel.classList.remove('touching');
        carousel.style.cursor = '';
    });

    // Touch events for mobile dragging
    carousel.addEventListener('touchstart', (e) => {
        isDragging = true;
        carousel.classList.add('touching');
        startPos = e.touches[0].clientX;
        scrollLeft = carousel.scrollLeft;
    }, { passive: true }); // Usar passive: true para melhor performance de rolagem

    carousel.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        // Não use preventDefault aqui para permitir rolagem vertical da página
        // A menos que você tenha uma lógica de `swipe` horizontal que precise bloqueá-la.
        const walk = (e.touches[0].clientX - startPos) * 1.5;
        carousel.scrollLeft = scrollLeft - walk;
    }, { passive: true }); 

    carousel.addEventListener('touchend', () => {
        isDragging = false;
        carousel.classList.remove('touching');
        updateButtons();
    });

    carousel.addEventListener('touchcancel', () => {
        isDragging = false;
        carousel.classList.remove('touching');
        updateButtons();
    });

    // Click event handlers for buttons
    prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        carousel.scrollBy({ left: -carousel.clientWidth * 0.8, behavior: 'smooth' });
    });
    
    nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        carousel.scrollBy({ left: carousel.clientWidth * 0.8, behavior: 'smooth' });
    });

    carousel.addEventListener('scroll', updateButtons, { passive: true });
    // Chama updateButtons após um pequeno atraso para garantir que o layout esteja renderizado
    setTimeout(updateButtons, 100);
};

// --- LÓGICA DE BUSCA (OMDb) ---
const searchMedia = async () => {
    const query = searchInput.value.trim();
    if (!query) return;
    showGenreResultsView();
    showLoader(resultsArea);
    searchBtn.disabled = true;
    try {
        const response = await axios.get(`https://www.omdbapi.com/?s=${query}&apikey=${OMDb_API_KEY}`);
        resultsArea.innerHTML = '';
        const header = document.createElement('div');
        header.className = 'search-results-header';
        header.innerHTML = `<h2>Resultados para: "${query}"</h2><button id="clear-search-btn">Voltar à Home</button>`;
        resultsArea.appendChild(header);
        document.getElementById('clear-search-btn').addEventListener('click', showHomepageView);

        if (response.data.Response === "True") {
            const grid = document.createElement('div');
            grid.className = 'genre-grid';
            response.data.Search.forEach(item => {
                const card = createMediaCard(item);
                card.addEventListener("click", () => openDetails(item.imdbID));
                grid.appendChild(card);
            });
            resultsArea.appendChild(grid);
        } else {
            showMessage(resultsArea, response.data.Error);
        }
    } catch (error) {
        showMessage(resultsArea, "Ocorreu um erro ao buscar.");
    } finally {
        searchBtn.disabled = false;
    }
};

// --- FUNÇÃO UNIFICADA PARA CRIAR CARDS ---
const createMediaCard = (item, rank = null) => {
    const isOMDb = !!item.imdbID;
    const title = item.Title || item.title || item.name;
    const year = item.Year || (item.release_date || item.first_air_date || '').substring(0, 4);
    const type = item.Type || item.media_type;
    const posterUrl = isOMDb ? item.Poster : `${TMDb_BASE_IMG_URL}${item.poster_path}`;
    const poster = (posterUrl.includes("N/A") || posterUrl.includes("null")) ? 'https://via.placeholder.com/280x420.png?text=Sem+Imagem' : posterUrl;
    const card = document.createElement("div");
    card.className = "movie-card";
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `${title} (${year})`);
    card.innerHTML = `${rank ? `<div class="trending-badge">${rank}</div>` : ''}<img src="${poster}" alt="Pôster de ${title}" loading="lazy"><div class="movie-info"><div class="movie-title">${title}</div><div class="movie-year">${year} (${type})</div></div>`;
    
    return card;
};

// --- LÓGICA DA JANELA MODAL DE DETALHES ---
const openDetailsFromTMDb = async (tmdbId, mediaType) => {
    const type = mediaType === 'tv' ? 'tv' : 'movie';
    showLoader(detailsContentContainer);
    detailsModal.style.display = "flex";
    disableScroll(); // Desabilita o scroll do body
    try {
        const response = await axios.get(`https://api.themoviedb.org/3/${type}/${tmdbId}/external_ids?api_key=${TMDb_API_KEY}`);
        if (response.data.imdb_id) await openDetails(response.data.imdb_id);
        else throw new Error("IMDb ID não encontrado.");
    } catch (error) {
        showMessage(detailsContentContainer, "Não foi possível carregar os detalhes.");
    }
};

const openDetails = async (imdbID) => {
    if (detailsModal.style.display !== "flex") {
        showLoader(detailsContentContainer);
        detailsModal.style.display = "flex";
        disableScroll(); // Desabilita o scroll do body
    }
    try {
        const response = await axios.get(`https://www.omdbapi.com/?i=${imdbID}&apikey=${OMDb_API_KEY}&plot=full`);
        currentMedia = response.data;
        renderDetails(currentMedia);
    } catch (error) {
        showMessage(detailsContentContainer, "Não foi possível carregar os detalhes.");
    }
};

const renderDetails = (data) => {
    const poster = data.Poster !== "N/A" ? data.Poster : 'https://via.placeholder.com/250x375.png?text=Sem+Imagem';
    detailsContentContainer.innerHTML = `<div id="details-grid"><img id="details-poster" src="${poster}" alt="Pôster de ${data.Title}"><div id="details-info"><h1>${data.Title}</h1><div id="details-meta"><span>${data.Year}</span><span>${data.Runtime}</span>${data.Genre.split(', ').map(g => `<span>${g}</span>`).join('')}</div><div class="director-tag">Dirigido por ${data.Director}</div><h3>Sinopse</h3><p id="details-plot">${data.Plot}</p><h3>Elenco</h3><div id="elenco-grid">${data.Actors.split(', ').map(a => `<div class="actor-card"><div class="actor-name">${a}</div></div>`).join('')}</div><div id="seasons-container"></div>${data.Type !== 'series' ? `<button id="stream-movie-btn">Assistir Agora</button>` : ''}</div></div>`;
    if (data.Type === 'series') fetchSeriesDetails(data.imdbID);
    else document.getElementById("stream-movie-btn").onclick = () => playMedia(data.imdbID, null);
};

const fetchSeriesDetails = async (imdbID) => {
    const container = document.getElementById("seasons-container");
    showLoader(container);
    try {
        const findRes = await axios.get(`https://api.themoviedb.org/3/find/${imdbID}?api_key=${TMDb_API_KEY}&external_source=imdb_id`);
        if (!findRes.data.tv_results.length) throw new Error("Série não encontrada.");
        currentTMDbID = findRes.data.tv_results[0].id;
        const seriesRes = await axios.get(`https://api.themoviedb.org/3/tv/${currentTMDbID}?api_key=${TMDb_API_KEY}&language=pt-BR`);
        container.innerHTML = `<h3>Temporadas</h3><select id="seasons-select"></select><ul id="episodes-list"></ul>`;
        const seasonsSelect = document.getElementById("seasons-select");
        seriesRes.data.seasons.filter(s => s.season_number > 0 && s.episode_count > 0).forEach(s => seasonsSelect.innerHTML += `<option value="${s.season_number}">Temporada ${s.season_number}</option>`);
        seasonsSelect.onchange = () => fetchEpisodes(currentTMDbID, seasonsSelect.value);
        fetchEpisodes(currentTMDbID, seasonsSelect.value);
    } catch (error) {
        showMessage(container, "Não foi possível carregar as temporadas.");
    }
};

const fetchEpisodes = async (tmdbID, season) => {
    const list = document.getElementById("episodes-list");
    showLoader(list);
    try {
        const response = await axios.get(`https://api.themoviedb.org/3/tv/${tmdbID}/season/${season}?api_key=${TMDb_API_KEY}&language=pt-BR`);
        list.innerHTML = "";
        response.data.episodes.forEach(ep => {
            const li = document.createElement("li");
            li.innerText = `Ep. ${ep.episode_number}: ${ep.name}`;
            li.onclick = () => playMedia(currentMedia.imdbID, tmdbID, season, ep.episode_number);
            list.appendChild(li);
        });
    } catch (error) {
        list.innerHTML = "<li>Não foi possível carregar os episódios.</li>";
    }
};

const playFirstMovie = async (tmdbId, mediaType) => {
    try {
        // Get IMDb ID from TMDb
        const type = mediaType === 'tv' ? 'tv' : 'movie';
        const response = await axios.get(`https://api.themoviedb.org/3/${type}/${tmdbId}/external_ids?api_key=${TMDb_API_KEY}`);
        
        if (response.data.imdb_id) {
            // Play the movie directly
            document.querySelectorAll('.carousel-section, .search-panel, #results-area, .section-divider').forEach(el => el.style.display = 'none');
            const playerUrl = `https://playerflixapi.com/filme/${response.data.imdb_id}`;
            mainPlayerContainer.innerHTML = `<iframe src="${playerUrl}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
            mainPlayerContainer.style.display = "block";
            enableScroll();
            window.scrollTo(0, 0);
        } else {
            // Fallback to details modal if no IMDb ID found
            openDetailsFromTMDb(tmdbId, mediaType);
        }
    } catch (error) {
        // Fallback to details modal on error
        openDetailsFromTMDb(tmdbId, mediaType);
    }
};

const playMedia = (imdbID, tmdbID, season, episode, startTime = 0) => {
    document.querySelectorAll('.carousel-section, .search-panel, #results-area, .section-divider').forEach(el => el.style.display = 'none');
    const playerUrl = (season && episode) ? `https://playerflixapi.com/serie/${tmdbID}/${season}/${episode}` : `https://playerflixapi.com/filme/${imdbID}`;
    
    // Adiciona parâmetro de tempo se fornecido
    const urlWithTime = startTime > 0 ? `${playerUrl}?t=${Math.floor(startTime)}` : playerUrl;
    
    mainPlayerContainer.innerHTML = `<iframe src="${urlWithTime}" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    mainPlayerContainer.style.display = "block";
    detailsModal.style.display = "none";
    enableScroll(); // Habilita o scroll ao fechar o modal de detalhes e abrir o player
    window.scrollTo(0, 0);
    
    // Salva o progresso inicial se o usuário estiver logado
    if (currentUser && currentMedia) {
        const watchData = {
            imdbId: imdbID,
            tmdbId: tmdbID,
            title: currentMedia.Title || currentMedia.title || 'Título Desconhecido',
            type: currentMedia.Type || (season ? 'series' : 'movie'),
            currentTime: startTime,
            duration: parseDuration(currentMedia.Runtime) || 7200, // 2 horas padrão se não tiver duração
            poster: currentMedia.Poster,
            season: season,
            episode: episode
        };
        
        salvarProgressoVisualizacao(currentUser.uid, watchData);
    }
};

// Função auxiliar para converter runtime em segundos
const parseDuration = (runtime) => {
    if (!runtime || runtime === "N/A") return null;
    const match = runtime.match(/(\d+)/);
    return match ? parseInt(match[1]) * 60 : null; // Converte minutos para segundos
};

// --- CONTROLE DE NAVEGAÇÃO E EVENTOS ---
const handleTabSwitch = ({ detail }) => {
    document.querySelectorAll('.nav-tab').forEach(tab => tab.classList.remove('active'));
    detail.element.classList.add('active');
    document.querySelectorAll('main.container').forEach(content => {
        content.style.display = content.id === detail.contentId ? 'block' : 'none';
    });
    if (detail.contentId === 'panel-content') {
        showHomepageView();
    }
};

const closeModal = () => {
    detailsModal.style.display = "none";
    detailsContentContainer.innerHTML = "";
    enableScroll(); // Reabilita o scroll do body ao fechar o modal
};

// --- FUNÇÃO PARA FECHAR SIDEBAR ---
function closeSidebar() {
    sidebarToggle.classList.remove('active');
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
    document.body.classList.remove('sidebar-open');
    enableScroll();
}

// --- INICIALIZAÇÃO E LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
    observarEstadoAuth(user => {
        if (!user) {
            window.location.href = 'login.html';
        } else {
            currentUser = user; // Armazena o usuário atual
            initHomepage();
        }
    });

    // Lógica do toggle da sidebar
    sidebarToggle.addEventListener('click', function(e) {
        e.stopPropagation(); // Impede que o clique no botão se propague para o overlay
        this.classList.toggle('active');
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
        document.body.classList.toggle('sidebar-open');
        
        if (sidebar.classList.contains('active')) {
            disableScroll();
        } else {
            enableScroll();
        }
    });
    
    // Listeners para fechar a sidebar ao clicar no overlay
    overlay.addEventListener('click', closeSidebar);
    overlay.addEventListener('touchstart', closeSidebar);
    
    // Botão de busca e input
    searchBtn.addEventListener("click", searchMedia);
    searchInput.addEventListener("keypress", (e) => e.key === "Enter" && searchMedia());
    
    // Melhorar a experiência do teclado móvel
    searchInput.addEventListener("focus", () => {
        setTimeout(() => {
            searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
    });
    
    // Lógica para itens de categoria
    categoryItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault(); 
            document.querySelector('.category-item.active')?.classList.remove('active');
            item.classList.add('active');
            const genreId = item.getAttribute('data-genre-id');
            fetchByGenre(genreId, 1);
            closeSidebar(); // Fecha sidebar sempre após seleção de categoria
        });
    });

    logoContainer.addEventListener('click', (e) => {
        e.preventDefault();
        showHomepageView();
        closeSidebar(); // Fecha sidebar sempre ao clicar no logo
    });

    // Continue Watching button event listener
    continueWatchingBtn.addEventListener('click', (e) => {
        e.preventDefault();
        fetchContinueWatching();
        closeSidebar(); // Fecha sidebar após clicar em Continue Watching
    });

    detailsClose.onclick = closeModal;
    window.addEventListener("click", (e) => e.target === detailsModal && closeModal());
    window.addEventListener('mousemove', e => document.body.style.setProperty('--mouse-y', `${e.clientY}px`));
    window.addEventListener('switch-tab', handleTabSwitch);

    // Lógica do modal de logout
    btnLogout.addEventListener('click', (e) => {
        e.preventDefault();
        logoutConfirmModal.style.display = 'flex';
        disableScroll(); // Desabilita o scroll do body ao abrir o modal
        requestAnimationFrame(() => {
            logoutConfirmModal.classList.add('visible');
            logoutConfirmModal.querySelector('.modal-content').style.transform = 'translateY(0)';
        });
    });

    cancelLogoutBtn.addEventListener('click', () => {
        logoutConfirmModal.classList.remove('visible');
        logoutConfirmModal.querySelector('.modal-content').style.transform = 'translateY(-20px)';
        setTimeout(() => {
            logoutConfirmModal.style.display = 'none';
            enableScroll(); // Habilita o scroll do body ao fechar o modal
        }, 300);
    });

    confirmLogoutBtn.addEventListener('click', () => {
        confirmLogoutBtn.disabled = true;
        confirmLogoutBtn.innerHTML = '<i class="bi bi-hourglass-split"></i>Saindo...';
        deslogarUsuario().then(() => window.location.href = 'login.html');
    });

    // Mantenha o listener para fechar o modal de logout ao clicar fora dele
    window.addEventListener("click", (e) => {
        if (e.target === logoutConfirmModal) {
            logoutConfirmModal.classList.remove('visible');
            logoutConfirmModal.querySelector('.modal-content').style.transform = 'translateY(-20px)';
            setTimeout(() => {
                logoutConfirmModal.style.display = 'none';
                enableScroll(); // Habilita o scroll do body ao fechar o modal
            }, 300);
        }
    });
});