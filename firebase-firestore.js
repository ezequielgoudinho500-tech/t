// firebase-firestore.js

// 1. Importa a instância do banco de dados (db) que já foi configurada
import { db } from './firebase-config.js';

// 2. Importa as funções do Firestore que vamos usar
import {
    doc,         // Para referenciar um documento específico
    setDoc,      // Para criar ou sobrescrever um documento
    getDoc,      // Para buscar um documento
    updateDoc,   // Para atualizar um documento sem sobrescrevê-lo
    arrayUnion,  // Para adicionar um item a um array no banco
    arrayRemove  // Para remover um item de um array no banco
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


/**
 * Cria ou atualiza o perfil de um usuário no Firestore.
 * Geralmente chamado logo após o cadastro do usuário.
 * @param {string} userId - O ID do usuário (vindo do Firebase Auth).
 * @param {object} userData - Os dados a serem salvos (ex: { email: '...', nome: '...', criadoEm: ... }).
 */
export async function criarPerfilUsuario(userId, userData) {
    try {
        // Cria uma referência para o documento do usuário na coleção 'usuarios'
        const userDocRef = doc(db, "usuarios", userId);
        // Usa setDoc para criar o documento com os dados fornecidos
        await setDoc(userDocRef, userData);
        console.log("Perfil do usuário criado/atualizado no Firestore com ID:", userId);
    } catch (error) {
        console.error("Erro ao criar perfil do usuário:", error);
    }
}

/**
 * Busca os dados do perfil de um usuário no Firestore.
 * @param {string} userId - O ID do usuário a ser buscado.
 * @returns {object|null} Os dados do usuário se encontrado, ou null se não existir.
 */
export async function buscarPerfilUsuario(userId) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        const docSnap = await getDoc(userDocRef);

        if (docSnap.exists()) {
            console.log("Dados do perfil encontrados:", docSnap.data());
            return docSnap.data();
        } else {
            console.log("Nenhum perfil encontrado para este usuário.");
            return null;
        }
    } catch (error) {
        console.error("Erro ao buscar perfil:", error);
        return null;
    }
}

/**
 * Adiciona um filme à lista de favoritos de um usuário.
 * @param {string} userId - O ID do usuário.
 * @param {string} filmeId - O ID do filme a ser adicionado (ex: 'tt0133093').
 */
export async function adicionarFilmeFavorito(userId, filmeId) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        // Usa updateDoc com arrayUnion para adicionar o filmeId ao array 'favoritos'
        // Se o array não existir, ele será criado.
        // Se o filme já estiver na lista, nada acontece.
        await updateDoc(userDocRef, {
            favoritos: arrayUnion(filmeId)
        });
        console.log(`Filme ${filmeId} adicionado aos favoritos de ${userId}`);
    } catch (error) {
        console.error("Erro ao adicionar filme favorito:", error);
    }
}

/**
 * Remove um filme da lista de favoritos de um usuário.
 * @param {string} userId - O ID do usuário.
 * @param {string} filmeId - O ID do filme a ser removido.
 */
export async function removerFilmeFavorito(userId, filmeId) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        // Usa updateDoc com arrayRemove para remover o filmeId do array 'favoritos'
        await updateDoc(userDocRef, {
            favoritos: arrayRemove(filmeId)
        });
        console.log(`Filme ${filmeId} removido dos favoritos de ${userId}`);
    } catch (error) {
        console.error("Erro ao remover filme favorito:", error);
    }
}

/**
 * Adiciona ou atualiza o progresso de visualização de um filme/série.
 * @param {string} userId - O ID do usuário.
 * @param {object} watchData - Dados do progresso: { imdbId, tmdbId, title, type, currentTime, duration, season?, episode?, lastWatched }
 */
export async function salvarProgressoVisualizacao(userId, watchData) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        const watchKey = `${watchData.imdbId}_${watchData.season || ''}_${watchData.episode || ''}`;
        
        // Busca o documento atual do usuário
        const docSnap = await getDoc(userDocRef);
        let currentData = docSnap.exists() ? docSnap.data() : {};
        
        // Inicializa o objeto continueWatching se não existir
        if (!currentData.continueWatching) {
            currentData.continueWatching = {};
        }
        
        // Adiciona/atualiza o progresso
        currentData.continueWatching[watchKey] = {
            ...watchData,
            lastWatched: new Date().toISOString(),
            progressPercent: Math.round((watchData.currentTime / watchData.duration) * 100)
        };
        
        // Atualiza o documento
        await updateDoc(userDocRef, {
            continueWatching: currentData.continueWatching
        });
        
        console.log(`Progresso salvo para ${watchData.title}`);
    } catch (error) {
        console.error("Erro ao salvar progresso:", error);
    }
}

/**
 * Busca todos os itens em progresso de visualização de um usuário.
 * @param {string} userId - O ID do usuário.
 * @returns {Array} Lista de itens em progresso, ordenados por data de última visualização.
 */
export async function buscarProgressoVisualizacao(userId) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        const docSnap = await getDoc(userDocRef);
        
        if (docSnap.exists() && docSnap.data().continueWatching) {
            const continueWatching = docSnap.data().continueWatching;
            
            // Converte o objeto em array e filtra apenas itens não finalizados (menos de 90% assistido)
            const watchList = Object.values(continueWatching)
                .filter(item => item.progressPercent < 90)
                .sort((a, b) => new Date(b.lastWatched) - new Date(a.lastWatched));
            
            console.log("Progresso de visualização encontrado:", watchList);
            return watchList;
        } else {
            console.log("Nenhum progresso de visualização encontrado.");
            return [];
        }
    } catch (error) {
        console.error("Erro ao buscar progresso:", error);
        return [];
    }
}

/**
 * Remove um item da lista de "Continue Watching".
 * @param {string} userId - O ID do usuário.
 * @param {string} imdbId - O ID do filme/série.
 * @param {number} season - Temporada (opcional, para séries).
 * @param {number} episode - Episódio (opcional, para séries).
 */
export async function removerProgressoVisualizacao(userId, imdbId, season = null, episode = null) {
    try {
        const userDocRef = doc(db, "usuarios", userId);
        const watchKey = `${imdbId}_${season || ''}_${episode || ''}`;
        
        const docSnap = await getDoc(userDocRef);
        if (docSnap.exists() && docSnap.data().continueWatching) {
            const currentData = docSnap.data();
            delete currentData.continueWatching[watchKey];
            
            await updateDoc(userDocRef, {
                continueWatching: currentData.continueWatching
            });
            
            console.log(`Progresso removido para ${watchKey}`);
        }
    } catch (error) {
        console.error("Erro ao remover progresso:", error);
    }
}