import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-auth.js";
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "https://www.gstatic.com/firebasejs/9.6.7/firebase-functions.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDXe5e67NFKDAvseE_aFC7Ljzd5vNlFGWs",
    authDomain: "floodguardv3.firebaseapp.com",
    projectId: "floodguardv3",
    storageBucket: "floodguardv3.firebasestorage.app",
    messagingSenderId: "790295676853",
    appId: "1:790295676853:web:22ead07b92b7e8b8a03bfc"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app, 'us-central1'); // Ensure region is specified

// --- Function to load users ---
async function loadUsers(user) {
    const tableBody = document.getElementById('user-table-body');
    if (!tableBody) return;
    tableBody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';

    try {
        const idToken = await user.getIdToken();
        const functionUrl = `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/getAllUsers`;

        const response = await fetch(functionUrl, {
            method: 'POST', // onRequest functions respond to POST
            headers: {
                'Authorization': `Bearer ${idToken}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `Server responded with status ${response.status}`);
        }

        const result = await response.json();
        const users = result.users;
        tableBody.innerHTML = ''; // Clear loading message

        if (!users || users.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">No users found.</td></tr>';
            return;
        }

        users.forEach(u => {
            const role = u.customClaims && u.customClaims.admin ? 'admin' : 'user';
            const isProtected = u.email === 'karl@gmail.com';
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${u.displayName || 'N/A'}</td>
                <td>${u.email} ${isProtected ? '<span style="color: #dc2626; font-weight: bold;">(Protected Admin)</span>' : ''}</td>
                <td>
                    <select class="role-select" data-uid="${u.uid}" ${isProtected && role === 'admin' ? 'disabled' : ''}>
                        <option value="user" ${role === 'user' ? 'selected' : ''}>User</option>
                        <option value="admin" ${role === 'admin' ? 'selected' : ''}>Admin</option>
                    </select>
                </td>
                <td>
                    <button class="save-role-btn" data-uid="${u.uid}" ${isProtected && role === 'admin' ? 'disabled' : ''}>
                        ${isProtected && role === 'admin' ? 'Protected' : 'Save'}
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });

        // Add event listeners to the new save buttons
        document.querySelectorAll('.save-role-btn').forEach(button => {
            button.addEventListener('click', async (event) => {
                const uid = event.target.dataset.uid;
                await saveRole(uid);
            });
        });

    } catch (error) {
        console.error("Error fetching users:", error);
        tableBody.innerHTML = `<tr><td colspan="4">Error loading users: ${error.message}</td></tr>`;
    }
}

// --- Function to save a user's role ---
async function saveRole(uid) {
    const select = document.querySelector(`.role-select[data-uid="${uid}"]`);
    const button = document.querySelector(`.save-role-btn[data-uid="${uid}"]`);
    const newRole = select.value;
    const user = auth.currentUser;

    if (!user) {
        alert("Authentication error. Please refresh and try again.");
        return;
    }

    // Disable button and show loading state
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Updating...';

    if (confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
        try {
            const idToken = await user.getIdToken(true); // Force refresh token

            const functionUrl = `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net/updateUserRole`;

            const response = await fetch(functionUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${idToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ data: { uid: uid, role: newRole } })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Server responded with status ${response.status}`);
            }

            const result = await response.json();
            
            // Show success message
            const successMessage = document.getElementById('success-message');
            if (successMessage) {
                successMessage.style.display = 'block';
                setTimeout(() => {
                    successMessage.style.display = 'none';
                }, 3000);
            }
            
            // Wait a moment for the server-side changes to propagate
            setTimeout(async () => {
                await loadUsers(user); // Refresh the user list
            }, 1000);

        } catch (error) {
            console.error("Error updating role:", error);
            alert(`Error updating role: ${error.message}`);
            // Reset button state on error
            button.disabled = false;
            button.textContent = originalText;
        }
    } else {
        // Reset button state if cancelled
        button.disabled = false;
        button.textContent = originalText;
    }
}


// --- Main logic ---
onAuthStateChanged(auth, (user) => {
    if (user) {
        // User is signed in.
        user.getIdTokenResult().then((idTokenResult) => {
            // Check if the user is an admin.
            if (!!idTokenResult.claims.admin) {
                loadUsers(user);
            } else {
                alert("You do not have permission to view this page.");
                window.location.href = '/index.html';
            }
        });
    } else {
        // User is signed out.
        window.location.href = '/auth/auth.html';
    }
});
