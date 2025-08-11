// firebase-auth.js

import { auth } from './firebase-config.js'; 
import { 
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Função para cadastrar um novo usuário
export async function cadastrarUsuario(email, senha) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, senha);
        return { success: true, user: userCredential.user };
    } catch (error) {
        console.error("Erro no cadastro:", error.code, error.message);
        return { success: false, error: error.message };
    }
}

// Função para fazer login
export async function logarUsuario(email, senha) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, senha);
        return { success: true, user: userCredential.user };
    } catch (error) {
        console.error("Erro no login:", error.code, error.message);
        return { success: false, error: error.message };
    }
}

// Função para fazer logout
export function deslogarUsuario() {
    return signOut(auth);
}

// Função para "escutar" se o usuário está logado ou não
export function observarEstadoAuth(callback) {
    return onAuthStateChanged(auth, callback);
}