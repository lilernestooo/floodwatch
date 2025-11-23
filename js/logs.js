import { getAuth, onAuthStateChanged, getIdTokenResult } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getDatabase, ref, onValue, push, set, serverTimestamp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-database.js";
import { app } from '/js/firebase-config.js';

// Initialize Firebase services
const auth = getAuth(app);
const database = getDatabase(app);

// Sample log data - in production this would come from Firebase
let systemLogs = [
    {
        id: 1,
        timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(), // 5 minutes ago
        level: 'info',
        source: 'sensor',
        message: 'Sensor data received successfully',
        details: 'Barangay Sulipan - Water level: 1.2m'
    },
    {
        id: 2,
        timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(), // 15 minutes ago
        level: 'warning',
        source: 'sensor',
        message: 'Water level approaching caution threshold',
        details: 'Barangay Paligui - Water level: 1.8m'
    },
    {
        id: 3,
        timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 minutes ago
        level: 'success',
        source: 'auth',
        message: 'User login successful',
        details: 'User: karl@gmail.com'
    },
    {
        id: 4,
        timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(), // 45 minutes ago
        level: 'info',
        source: 'system',
        message: 'Database connection established',
        details: 'Firebase Realtime Database connected'
    },
    {
        id: 5,
        timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(), // 1 hour ago
        level: 'error',
        source: 'sensor',
        message: 'Sensor communication timeout',
        details: 'Barangay San Vicente - No data received for 5 minutes'
    },
    {
        id: 6,
        timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(), // 1.5 hours ago
        level: 'info',
        source: 'database',
        message: 'Notification posted successfully',
        details: 'Public notification: System maintenance scheduled'
    },
    {
        id: 7,
        timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(), // 2 hours ago
        level: 'success',
        source: 'system',
        message: 'Backup completed successfully',
        details: 'Daily database backup completed'
    },
    {
        id: 8,
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(), // 3 hours ago
        level: 'warning',
        source: 'auth',
        message: 'Multiple failed login attempts',
        details: 'IP: 192.168.1.100 - 3 failed attempts'
    }
];

let filteredLogs = [...systemLogs];

// Initialize the logs page
document.addEventListener('DOMContentLoaded', () => {
    // Set today's date as default
    const dateFilter = document.getElementById('dateFilter');
    dateFilter.value = new Date().toISOString().split('T')[0];

    // Add event listeners for filters
    document.getElementById('levelFilter').addEventListener('change', filterLogs);
    document.getElementById('sourceFilter').addEventListener('change', filterLogs);
    document.getElementById('dateFilter').addEventListener('change', filterLogs);

    // Initial render
    renderLogs();
    updateStatistics();
});

// Firebase authentication and admin check
onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = '/auth/auth.html';
        return;
    }

    try {
        // Check if user is admin
        const tokenResult = await getIdTokenResult(user);
        const isAdmin = tokenResult.claims.admin === true;

        if (!isAdmin) {
            alert('Access denied. Admin privileges required.');
            window.location.href = '/index.html';
            return;
        }

        // Update user display name
        const userDisplayName = document.getElementById('userDisplayName');
        if (userDisplayName) {
            const displayName = user.displayName || user.email?.split('@')[0] || 'Admin';
            userDisplayName.innerHTML = `Welcome <br> ${displayName}`;
        }

        // Show admin links
        const adminLinks = ['admin-dashboard-link', 'feedback-admin-link', 'logs-link'];
        adminLinks.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.style.display = 'block';
        });

        // Log the admin access
        logEvent('info', 'auth', 'Admin accessed system logs', `User: ${user.email}`);

    } catch (error) {
        console.error('Error checking admin status:', error);
        window.location.href = '/index.html';
    }
});

// Function to log events (for future use)
function logEvent(level, source, message, details = '') {
    const newLog = {
        id: systemLogs.length + 1,
        timestamp: new Date().toISOString(),
        level: level,
        source: source,
        message: message,
        details: details
    };
    
    systemLogs.unshift(newLog); // Add to beginning of array
    
    // In production, this would be saved to Firebase
    // const logsRef = ref(database, 'systemLogs');
    // push(logsRef, newLog);
    
    // Update display if filters match
    if (shouldIncludeLog(newLog)) {
        filteredLogs.unshift(newLog);
        renderLogs();
        updateStatistics();
    }
}

// Filter logs based on selected criteria
function filterLogs() {
    const levelFilter = document.getElementById('levelFilter').value;
    const sourceFilter = document.getElementById('sourceFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;

    filteredLogs = systemLogs.filter(log => {
        // Level filter
        if (levelFilter !== 'all' && log.level !== levelFilter) {
            return false;
        }

        // Source filter
        if (sourceFilter !== 'all' && log.source !== sourceFilter) {
            return false;
        }

        // Date filter
        if (dateFilter) {
            const logDate = new Date(log.timestamp).toDateString();
            const filterDate = new Date(dateFilter).toDateString();
            if (logDate !== filterDate) {
                return false;
            }
        }

        return true;
    });

    renderLogs();
    updateStatistics();
}

// Check if log should be included based on current filters
function shouldIncludeLog(log) {
    const levelFilter = document.getElementById('levelFilter').value;
    const sourceFilter = document.getElementById('sourceFilter').value;
    const dateFilter = document.getElementById('dateFilter').value;

    if (levelFilter !== 'all' && log.level !== levelFilter) return false;
    if (sourceFilter !== 'all' && log.source !== sourceFilter) return false;
    
    if (dateFilter) {
        const logDate = new Date(log.timestamp).toDateString();
        const filterDate = new Date(dateFilter).toDateString();
        if (logDate !== filterDate) return false;
    }

    return true;
}

// Render logs table
function renderLogs() {
    const tbody = document.getElementById('logsTableBody');
    
    if (filteredLogs.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="no-logs">
                    <i class="fas fa-info-circle"></i> No logs found matching the selected criteria.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filteredLogs.map(log => `
        <tr>
            <td class="log-timestamp">${formatTimestamp(log.timestamp)}</td>
            <td><span class="log-level ${log.level}">${log.level.toUpperCase()}</span></td>
            <td class="log-source">${log.source.toUpperCase()}</td>
            <td class="log-message">${log.message}</td>
            <td class="log-details">${log.details}</td>
        </tr>
    `).join('');
}

// Update statistics
function updateStatistics() {
    const today = new Date().toDateString();
    
    // Total logs
    document.getElementById('totalLogs').textContent = systemLogs.length;
    
    // Today's logs
    const todayLogs = systemLogs.filter(log => 
        new Date(log.timestamp).toDateString() === today
    ).length;
    document.getElementById('todayLogs').textContent = todayLogs;
    
    // Error count
    const errorCount = systemLogs.filter(log => log.level === 'error').length;
    document.getElementById('errorCount').textContent = errorCount;
    
    // Warning count
    const warningCount = systemLogs.filter(log => log.level === 'warning').length;
    document.getElementById('warningCount').textContent = warningCount;
}

// Format timestamp for display
function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });
}

// Export the logEvent function for use by other modules
window.FloodWatchLogger = {
    logEvent: logEvent
};

// Listen for sensor data changes to create automatic logs
const sensor1Ref = ref(database, 'sensors/sensor1');
onValue(sensor1Ref, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        const level = data.status || 'unknown';
        const waterLevel = data.waterLevel || 'N/A';
        
        if (level === 'danger') {
            logEvent('error', 'sensor', 'DANGER water level detected', `Barangay Sulipan - ${waterLevel}ft`);
        } else if (level === 'warning') {
            logEvent('warning', 'sensor', 'WARNING water level detected', `Barangay Sulipan - ${waterLevel}ft`);
        }
    }
});

const sensor2Ref = ref(database, 'sensors/sensor2');
onValue(sensor2Ref, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        const level = data.status || 'unknown';
        const waterLevel = data.waterLevel || 'N/A';
        
        if (level === 'danger') {
            logEvent('error', 'sensor', 'DANGER water level detected', `Barangay Paligui - ${waterLevel}ft`);
        } else if (level === 'warning') {
            logEvent('warning', 'sensor', 'WARNING water level detected', `Barangay Paligui - ${waterLevel}ft`);
        }
    }
});

const sensor3Ref = ref(database, 'sensors/sensor3');
onValue(sensor3Ref, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        const level = data.status || 'unknown';
        const waterLevel = data.waterLevel || 'N/A';
        
        if (level === 'danger') {
            logEvent('error', 'sensor', 'DANGER water level detected', `Barangay San Vicente - ${waterLevel}ft`);
        } else if (level === 'warning') {
            logEvent('warning', 'sensor', 'WARNING water level detected', `Barangay San Vicente - ${waterLevel}ft`);
        }
    }
});
