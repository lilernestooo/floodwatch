// Firebase v9 modular auth page script
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { app } from '/js/firebase-config.js';

// Grab DOM elements
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const toggleBtn = document.getElementById('toggleBtn');
const toggleText = document.getElementById('toggleText');

let isLoginForm = true;
let currentFormType = '';

const auth = getAuth(app);

// Utility UI helpers
function showSuccessMessage(message){
    const div = document.createElement('div');
    div.className='success-message';
    div.textContent = `✅ ${message}`;
    document.body.appendChild(div);
    requestAnimationFrame(()=>div.classList.add('show'));
    setTimeout(()=>{div.classList.remove('show'); setTimeout(()=>div.remove(),300);},4000);
}

// Removed Terms & Conditions modal logic (no longer present in HTML)

toggleBtn.addEventListener('click',()=>{
    if(isLoginForm){
        loginForm.classList.remove('active');
        registerForm.classList.add('active');
        toggleText.textContent='Already have an account?';
        toggleBtn.textContent='Sign In';
    }else{
        registerForm.classList.remove('active');
        loginForm.classList.add('active');
        toggleText.textContent="Don't have an account?";
        toggleBtn.textContent='Create Account';
    }
    isLoginForm = !isLoginForm;
});

function attachSubmitHandlers(){
    // Login
    loginForm.addEventListener('submit', async (e)=>{
        e.preventDefault();
        const btn = loginForm.querySelector('.submit-btn');
        btn.classList.add('loading');
        try{
            const email = loginForm.email.value.trim();
            const password = loginForm.password.value;
            await signInWithEmailAndPassword(auth, email, password);
            showSuccessMessage('Login successful! Redirecting...');
            loginForm.reset();
            setTimeout(() => { window.location.replace('/index.html'); }, 800);
        }catch(err){
            alert(err.message);
        } finally {
            btn.classList.remove('loading');
        }
    });

    // Registration
    registerForm.addEventListener('submit', async (e)=>{
        e.preventDefault();
        const btn = registerForm.querySelector('.submit-btn');
        btn.classList.add('loading');
        const email = registerForm.email.value.trim();
        const password = registerForm.password.value;
        const confirmPassword = registerForm.confirmPassword.value;
        const name = registerForm.name.value.trim();
        if(password !== confirmPassword){
            alert('Passwords do not match.');
            btn.classList.remove('loading');
            return;
        }
        try{
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            try { await updateProfile(cred.user, { displayName: name }); } catch(profileErr){ console.warn('Profile update failed', profileErr); }
            showSuccessMessage('Registration successful! Redirecting...');
            registerForm.reset();
            setTimeout(() => { window.location.replace('/index.html'); }, 1000);
        }catch(err){
            alert(err.message);
        } finally {
            btn.classList.remove('loading');
        }
    });

    // Password confirm UI feedback
    const confirm = document.getElementById('confirmPassword');
    if (confirm) {
        confirm.addEventListener('input',()=>{
            const pwd = document.getElementById('registerPassword').value;
            confirm.style.borderColor = (pwd && confirm.value && pwd!==confirm.value)? '#ef4444':'#e5e7eb';
        });
    }
}

attachSubmitHandlers();

// If user is already signed in, redirect away from auth page immediately
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Avoid flicker: small timeout allows UI to render success if coming from submit
        setTimeout(() => {
            if (location.pathname.includes('/auth/')) {
                window.location.replace('/index.html');
            }
        }, 100);
    }
});
