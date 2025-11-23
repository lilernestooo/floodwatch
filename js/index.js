import { getAuth, onAuthStateChanged, signOut, getIdTokenResult } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";
import { getDatabase, ref, onValue, push, set } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-database.js";
import { app } from '/js/firebase-config.js';

// Initialize all Firebase services ONCE.
const auth = getAuth(app);
const db = getFirestore(app);
// IMPORTANT: If your ESP32 is still writing to the *other* project (without -1),
// point to that URL explicitly here. Change this to the project that actually
// shows the 'sensors/sensor1' data in the Firebase Console.
// Example choices:
//   'https://floodguardv3-default-rtdb.firebaseio.com'   (original project)
//   'https://floodguardv3-1-default-rtdb.firebaseio.com' (current auth project)
// Pick the one where you SEE the sensors node.
// Using the database that currently contains the sensors/sensor1 data (see Firebase Console screenshot)
const SENSOR_DB_URL = 'https://floodguardv3-default-rtdb.firebaseio.com';
const realtimedb = getDatabase(app, SENSOR_DB_URL);

let lastSensor1Data = null; // cache so we can re-render if needed
let userBarangayPreferences = {
    primaryBarangay: '',
    additionalAreas: []
}; // Store user's barangay preferences

// Mapping between sensors and barangays
const sensorBarangayMap = {
    'sensor1': 'sulipan',      // Barangay Sulipan
    'sensor2': 'paligui',      // Barangay Paligui  
    'sensor3': 'sanvicente'    // Barangay San Vicente
};

// Function to load user's barangay preferences
async function loadUserBarangayPreferences(userId) {
    try {
        const userContactRef = doc(db, 'userContacts', userId);
        const userContactSnap = await getDoc(userContactRef);
        
        if (userContactSnap.exists()) {
            const data = userContactSnap.data();
            userBarangayPreferences = {
                primaryBarangay: data.primaryBarangay || '',
                additionalAreas: data.additionalAreas || []
            };
            
            console.log('Loaded user barangay preferences:', userBarangayPreferences);
            
            // If no preferences set, show alerts for all areas (default behavior)
            if (!userBarangayPreferences.primaryBarangay && userBarangayPreferences.additionalAreas.length === 0) {
                userBarangayPreferences.additionalAreas = ['sulipan', 'paligui', 'sanvicente'];
                console.log('No barangay preferences found, showing all areas by default');
            }
        } else {
            // If no user contact document, show all areas by default
            userBarangayPreferences = {
                primaryBarangay: '',
                additionalAreas: ['sulipan', 'paligui', 'sanvicente']
            };
            console.log('No user contact document found, showing all areas by default');
        }
        
        // Update the danger popup with new preferences
        updateDangerPopup();
        
    } catch (error) {
        console.error('Error loading user barangay preferences:', error);
        // On error, show all areas by default
        userBarangayPreferences = {
            primaryBarangay: '',
            additionalAreas: ['sulipan', 'paligui', 'sanvicente']
        };
    }
}

// --- Real-time sensor data listener ---
const sensor1Ref = ref(realtimedb, 'sensors/sensor1');
onValue(sensor1Ref, (snapshot) => {
    const sensorData = snapshot.val();
    console.log('[Sensor1] Snapshot:', sensorData);
    lastSensor1Data = sensorData;
    updateSensorDisplay('sensor1', sensorData);
    if (sensorData) { evaluateDangerPopup('sensor1', sensorData); }
    const stamp = document.getElementById('sensor1-last');
    if (stamp && sensorData) {
        stamp.textContent = new Date().toLocaleTimeString();
    }
});

// --- Sensor 2 listener (new) ---
const sensor2Ref = ref(realtimedb, 'sensors/sensor2');
onValue(sensor2Ref, (snapshot) => {
    const data = snapshot.val();
    console.log('[Sensor2] Snapshot:', data);
    updateSensorDisplay('sensor2', data);
    if (data) { evaluateDangerPopup('sensor2', data); }
    const stamp = document.getElementById('sensor2-last');
    if (stamp && data) {
        stamp.textContent = new Date().toLocaleTimeString();
    }
});

// --- Sensor 3 listener ---
const sensor3Ref = ref(realtimedb, 'sensors/sensor3');
onValue(sensor3Ref, (snapshot) => {
    const data = snapshot.val();
    console.log('[Sensor3] Snapshot:', data);
    updateSensorDisplay('sensor3', data);
    if (data) { evaluateDangerPopup('sensor3', data); }
    const stamp = document.getElementById('sensor3-last');
    if (stamp && data) {
        stamp.textContent = new Date().toLocaleTimeString();
    }
});

// Aggregate listener to help debug missing sensor3 data
const sensorsRootRef = ref(realtimedb, 'sensors');
onValue(sensorsRootRef, (snapshot) => {
    const all = snapshot.val();
    if (!all) {
        console.log('[All Sensors Root] No sensors node');
        return;
    }
    const keys = Object.keys(all);
    console.log('[All Sensors Root Keys]', keys);
    // Fallback: bulk update UI from root snapshot (covers any listener gap)
    ['sensor1','sensor2','sensor3'].forEach(id => {
        if (all[id]) {
            updateSensorDisplay(id, all[id]);
        } else {
            // Only log if we previously saw this key but now missing
            if (keys.includes(id) === false) {
                console.log(`[Root Listener] ${id} not present in snapshot`);
            }
        }
    });
});


// (Sensor3 can be added in the same pattern when ready.)

function updateSensorDisplay(sensorId, sensorData) {
    const statusEl = document.getElementById(`${sensorId}-status`);
    const badgeEl = document.getElementById(`badge-${sensorId}`);
    const rowEl = document.getElementById(`row-${sensorId}`);
    
    // Check if this sensor is relevant to the user
    const sensorBarangay = sensorBarangayMap[sensorId];
    const isRelevantSensor = sensorBarangay && 
        (userBarangayPreferences.primaryBarangay === sensorBarangay || 
         userBarangayPreferences.additionalAreas.includes(sensorBarangay));
    
    // Add visual indicator for user's preferred barangays
    if (rowEl) {
        rowEl.classList.remove('user-primary', 'user-additional');
        if (userBarangayPreferences.primaryBarangay === sensorBarangay) {
            rowEl.classList.add('user-primary');
        } else if (userBarangayPreferences.additionalAreas.includes(sensorBarangay)) {
            rowEl.classList.add('user-additional');
        }
    }
    
    if (statusEl && sensorData) {
        // Combine status and water level for a more informative display
        const waterLevelFt = (sensorData.water_level / 30.48).toFixed(2);
        statusEl.textContent = `${sensorData.status} (${waterLevelFt} ft)`;

        // Add CSS classes for color-coding based on the status
        statusEl.classList.remove('status-safe', 'status-warning', 'status-critical', 'status-danger', 'status-standby');
        if (badgeEl) {
            badgeEl.classList.remove('safe','warning','critical','danger','standby');
        }
        if (sensorData.status === 'Danger') {
            statusEl.classList.add('status-danger');
            if (badgeEl) { badgeEl.textContent = 'DANGER'; badgeEl.classList.add('danger'); }
        } else if (sensorData.status === 'Critical') {
            statusEl.classList.add('status-critical');
            if (badgeEl) { badgeEl.textContent = 'CRITICAL'; badgeEl.classList.add('critical'); }
        } else if (sensorData.status === 'Warning') {
            statusEl.classList.add('status-warning');
            if (badgeEl) { badgeEl.textContent = 'WARNING'; badgeEl.classList.add('warning'); }
        } else if (sensorData.status === 'Standby') {
            statusEl.textContent = 'Standby';
            statusEl.classList.add('status-standby');
            if (badgeEl) { badgeEl.textContent = 'STANDBY'; badgeEl.classList.add('standby'); }
        } 
        else { // Covers "Safe" and any other state
            statusEl.classList.add('status-safe');
            if (badgeEl) { badgeEl.textContent = 'SAFE'; badgeEl.classList.add('safe'); }
        }
        if (rowEl && rowEl.classList.contains('pending')) rowEl.classList.remove('pending');
    } else if (statusEl) {
        // If we have never received data
        statusEl.textContent = sensorData === null ? '--' : 'Offline';
        statusEl.classList.remove('status-safe', 'status-warning', 'status-critical', 'status-danger', 'status-standby');
        if (badgeEl) { badgeEl.textContent = 'WAIT'; badgeEl.classList.add('standby'); }
    }
}

// --- Global Danger Popup Logic ---
// --- Enhanced Global Danger Popup Logic with persistence & multi-sensor aggregation ---
const latestSensorStates = {}; // sensorId -> data
const ACK_KEY = 'dangerAckSensors_v1';

function loadAckSet() {
    try {
        const raw = localStorage.getItem(ACK_KEY);
        if (!raw) return new Set();
        const arr = JSON.parse(raw);
        return new Set(Array.isArray(arr) ? arr : []);
    } catch { return new Set(); }
}
function saveAckSet(set) {
    try { localStorage.setItem(ACK_KEY, JSON.stringify(Array.from(set))); } catch {}
}

let acknowledgedSensors = loadAckSet();

function evaluateDangerPopup(sensorId, data) {
    latestSensorStates[sensorId] = data || {};
    updateDangerPopup();
}

function updateDangerPopup() {
    const popup = document.getElementById('dangerPopup');
    if (!popup) return;
    const listEl = document.getElementById('dangerPopupSensorsList');
    
    // Filter sensors based on user's barangay preferences
    const dangerSensors = Object.entries(latestSensorStates)
        .filter(([_, d]) => d && d.status === 'Danger')
        .filter(([id, _]) => {
            // Check if this sensor's barangay is in user's preferences
            const sensorBarangay = sensorBarangayMap[id];
            if (!sensorBarangay) return true; // Show if mapping not found
            
            // Show if it's the primary barangay or in additional areas
            return userBarangayPreferences.primaryBarangay === sensorBarangay ||
                   userBarangayPreferences.additionalAreas.includes(sensorBarangay);
        })
        .map(([id, d]) => ({ id, data: d }));

    // Remove acknowledgements for sensors no longer in danger
    let changed = false;
    acknowledgedSensors.forEach(id => {
        if (!dangerSensors.find(s => s.id === id)) { acknowledgedSensors.delete(id); changed = true; }
    });
    if (changed) saveAckSet(acknowledgedSensors);

    // Determine if there are unacknowledged danger sensors
    const unacked = dangerSensors.filter(s => !acknowledgedSensors.has(s.id));
    if (dangerSensors.length === 0 || unacked.length === 0) {
        popup.style.display = 'none';
        popup.setAttribute('aria-hidden','true');
        return;
    }

    if (listEl) {
        listEl.innerHTML = '';
        dangerSensors.forEach(({ id, data }) => {
            const li = document.createElement('li');
            const wl = data.water_level != null ? `${(data.water_level / 30.48).toFixed(2)} ft` : 'N/A';
            const rain = data.rain_intensity != null ? `${data.rain_intensity} mm` : 'N/A';
            li.textContent = `${id.toUpperCase()} - Water Level: ${wl} | Rain: ${rain}`;
            listEl.appendChild(li);
        });
    }
    popup.style.display = 'flex';
    popup.removeAttribute('aria-hidden');
    // Move focus for accessibility
    const dialog = popup.querySelector('[role="alertdialog"]');
    if (dialog) setTimeout(() => dialog.focus(), 30);
}

document.addEventListener('DOMContentLoaded', () => {
    const ackBtn = document.getElementById('dangerPopupAcknowledge');
    if (ackBtn) {
        ackBtn.addEventListener('click', () => {
            // Add all currently danger sensors to ack set
            Object.entries(latestSensorStates).forEach(([id, d]) => {
                if (d && d.status === 'Danger') acknowledgedSensors.add(id);
            });
            saveAckSet(acknowledgedSensors);
            const popup = document.getElementById('dangerPopup');
            if (popup) {
                popup.style.display = 'none';
                popup.setAttribute('aria-hidden','true');
            }
        });
    }
});


// --- User Authentication Listener ---
        // Handle user authentication state
        auth.onAuthStateChanged((user) => {
            if (user) {
                console.log("User logged in:", user.email);
                
                // Update user display in the navigation
                const userDisplayElement = document.getElementById('userDisplayName');
                if (userDisplayElement) {
                    const displayName = user.displayName || user.email.split('@')[0];
                    userDisplayElement.innerHTML = `Welcome <br><strong>${displayName}</strong>`;
                }
                
                // Get user's custom claims to check admin status
                user.getIdTokenResult().then((idTokenResult) => {
                    isAdmin = idTokenResult.claims.admin === true;
                    console.log(`User admin status: ${isAdmin}`);
                    
                    if (isAdmin) {
                        console.log("User is an admin - showing admin features");
                        
                        // Show admin posting form
                        const adminForm = document.getElementById('admin-post-form');
                        if (adminForm) {
                            adminForm.style.display = 'block';
                        }
                        
                        // Show admin dashboard link
                        const adminDashboardLink = document.getElementById('admin-dashboard-link');
                        if (adminDashboardLink) {
                            adminDashboardLink.style.display = 'block';
                        }
                        
                        // Show feedback admin link
                        const feedbackAdminLink = document.getElementById('feedback-admin-link');
                        if (feedbackAdminLink) {
                            feedbackAdminLink.style.display = 'block';
                        }
                        
                        // Show logs link
                        const logsLink = document.getElementById('logs-link');
                        if (logsLink) {
                            logsLink.style.display = 'block';
                        }
                    } else {
                        console.log("User is not an admin - hiding admin features");
                        
                        // Hide admin posting form
                        const adminForm = document.getElementById('admin-post-form');
                        if (adminForm) {
                            adminForm.style.display = 'none';
                        }
                        
                        // Hide admin dashboard link
                        const adminDashboardLink = document.getElementById('admin-dashboard-link');
                        if (adminDashboardLink) {
                            adminDashboardLink.style.display = 'none';
                        }
                        
                        // Hide feedback admin link
                        const feedbackAdminLink = document.getElementById('feedback-admin-link');
                        if (feedbackAdminLink) {
                            feedbackAdminLink.style.display = 'none';
                        }
                        
                        // Hide logs link
                        const logsLink = document.getElementById('logs-link');
                        if (logsLink) {
                            logsLink.style.display = 'none';
                        }
                    }
                }).catch((error) => {
                    console.error('Error getting user token:', error);
                    isAdmin = false;
                });

                // Load user's barangay preferences
                loadUserBarangayPreferences(user.uid);
                
                // Load notifications for all users
                loadNotifications();
            } else {
                console.log("User logged out");
                // Clear user display
                const userDisplayElement = document.getElementById('userDisplayName');
                if (userDisplayElement) {
                    userDisplayElement.innerHTML = 'Welcome <br> User';
                }
                window.location.href = 'auth/auth.html';
            }
        });
// --- Logout Function ---
window.logout = function() {
    if (confirm('Are you sure you want to logout from FloodGuard?')) {
        signOut(auth).then(() => {
            document.body.style.transition = 'opacity 0.5s ease';
            document.body.style.opacity = '0';
            setTimeout(() => {
                window.location.href = '/auth/auth.html';
            }, 500);
        }).catch((error) => {
            console.error('Logout Error:', error);
            alert('Failed to logout. Please try again.');
        });
    }
}


// --- DOMContentLoaded Listener for UI elements ---
document.addEventListener('DOMContentLoaded', () => {
    // Initialize weather system
    initializeWeather();
    
    const profileDropdown = document.querySelector('.profile-dropdown-container');
    const dropdownMenu = document.querySelector('.profile-dropdown-menu');

    if (profileDropdown) {
        profileDropdown.addEventListener('click', (event) => {
            event.stopPropagation();
            if (dropdownMenu) {
                dropdownMenu.classList.toggle('show');
            }
        });
    }

    // --- Community Report Form ---
    const reportForm = document.getElementById('reportForm');
    if (reportForm) {
        reportForm.addEventListener('submit', function (e) {
            e.preventDefault();

            // Get form values
            const description = document.getElementById('description').value;
            const location = document.getElementById('location').value;
            const severity = document.getElementById('severity').value;

            // Determine severity settings
            let borderClass = '';
            let statusText = '';
            if (severity === 'red') {
              borderClass = 'status-high';
              statusText = 'High Severity';
            } else if (severity === 'orange') {
              borderClass = 'status-moderate';
              statusText = 'Moderate Severity';
            } else {
              borderClass = 'status-normal';
              statusText = 'Low Severity';
            }

            // Create timestamp
            const timestamp = new Date().toLocaleString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true
            });

            // Create new message card
            const newMessage = document.createElement('div');
            newMessage.className = `message-card ${borderClass}`;
            newMessage.innerHTML = `
              <div class="message-header">
                <span class="message-sender">
                  <img src="design/images/default-user.png" alt="profile photo" class="profile-photo-small">
                  You
                </span>
                <span class="message-location">📍 ${location}</span>
              </div>
              <p class="message-content">${description}</p>
              <div class="message-status ${severity}">${statusText}</div>
              <p class="message-timestamp">Reported just now at ${timestamp}</p>
            `;

            // Append to message list
            document.getElementById('messageList').prepend(newMessage);

            // Clear form fields
            document.getElementById('reportForm').reset();
          });
    }
});


// --- Global Click Listener to close dropdowns ---
window.onclick = function(event) {
    const dropdownMenu = document.querySelector('.profile-dropdown-menu');
    if (dropdownMenu && !event.target.closest('.profile-dropdown-container')) {
        if (dropdownMenu.classList.contains('show')) {
            dropdownMenu.classList.remove('show');
        }
    }

    const modal = document.getElementById('ratingModal');
    if (modal && event.target == modal) {
        closeRatingModal();
    }
}


// --- All other functions from your original file ---

// Weather data storage and state management
let currentWeatherData = null;
let previousWeatherData = null;
let weatherUpdateInterval = null;
let isWeatherLoading = false;

// Enhanced weather fetching with accurate API and change detection
async function fetchWeather() {
    if (isWeatherLoading) return;
    isWeatherLoading = true;
    const latitude = 14.9377;
    const longitude = 120.7326;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,rain,wind_speed_10m,wind_direction_10m,pressure_msl&hourly=temperature_2m,relative_humidity_2m,rain,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Asia%2FManila&forecast_days=1`;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        previousWeatherData = currentWeatherData;
        currentWeatherData = data;
        updateWeatherDisplay(data);
        if (previousWeatherData) checkWeatherChanges(previousWeatherData, data);
        updateWeatherStatus('online');
    } catch (error) {
        console.error("Error fetching weather:", error);
        displayWeatherError();
        updateWeatherStatus('offline');
    } finally {
        isWeatherLoading = false;
    }
}

function updateWeatherDisplay(data) {
    const weatherContainer = document.getElementById('weatherData');
    if (!weatherContainer) return;
    const current = data.current;
    const weatherConditions = {
        0: { condition: "Clear sky", icon: "☀️", alert: false }, 1: { condition: "Mainly clear", icon: "🌤️", alert: false }, 2: { condition: "Partly cloudy", icon: "⛅", alert: false }, 3: { condition: "Overcast", icon: "☁️", alert: false }, 45: { condition: "Fog", icon: "🌫️", alert: true }, 48: { condition: "Depositing rime fog", icon: "❄️", alert: true }, 51: { condition: "Light drizzle", icon: "🌦️", alert: false }, 53: { condition: "Moderate drizzle", icon: "🌦️", alert: false }, 55: { condition: "Dense drizzle", icon: "🌧️", alert: true }, 61: { condition: "Light rain", icon: "🌧️", alert: false }, 63: { condition: "Moderate rain", icon: "🌧️", alert: true }, 65: { condition: "Heavy rain", icon: "⛈️", alert: true }, 71: { condition: "Light snow", icon: "❄️", alert: false }, 73: { condition: "Moderate snow", icon: "❄️", alert: true }, 75: { condition: "Heavy snow", icon: "❄️", alert: true }, 77: { condition: "Snow grains", icon: "❄️", alert: true }, 80: { condition: "Light rain showers", icon: "🌦️", alert: false }, 81: { condition: "Moderate rain showers", icon: "🌧️", alert: true }, 82: { condition: "Violent rain showers", icon: "⛈️", alert: true }, 95: { condition: "Thunderstorm", icon: "⚡", alert: true }, 96: { condition: "Thunderstorm with hail", icon: "⛈️", alert: true }, 99: { condition: "Severe thunderstorm", icon: "⛈️", alert: true }
    };
    const weatherInfo = weatherConditions[current.weather_code] || { condition: "Unknown", icon: "❓", alert: false };
    const getWindDirection = (degrees) => {
        const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
        return directions[Math.round(degrees / 22.5) % 16];
    };
    weatherContainer.innerHTML = `<div class="weather-data"><p><span class="weather-icon">🌡️</span> Temperature: <strong>${current.temperature_2m}°C</strong></p><p><span class="weather-icon">💧</span> Humidity: <strong>${current.relative_humidity_2m}%</strong></p><p><span class="weather-icon">${weatherInfo.icon}</span> Condition: <strong>${weatherInfo.condition}</strong></p><p><span class="weather-icon">🌧️</span> Rain: <strong>${current.rain} mm/h</strong></p><p><span class="weather-icon">💨</span> Wind: <strong>${current.wind_speed_10m} km/h ${getWindDirection(current.wind_direction_10m)}</strong></p><p><span class="weather-icon">🎚️</span> Pressure: <strong>${current.pressure_msl} hPa</strong></p><p style="font-size: 14px; color: rgba(255,255,255,0.8); margin-top: 10px;"><span class="weather-icon">🔄</span> Last updated: ${new Date().toLocaleTimeString()}</p></div>`;
    checkWeatherAlerts(current, weatherInfo);
}

function checkWeatherAlerts(current, weatherInfo) {
    const alertContainer = document.getElementById('weatherAlert');
    if (!alertContainer) return;
    let alertMessage = '';
    let showAlert = false;
    if (current.rain > 5) { alertMessage = `⚠️ Heavy rainfall detected (${current.rain} mm/h). Monitor flood levels closely.`; showAlert = true; }
    else if (current.wind_speed_10m > 40) { alertMessage = `💨 Strong winds detected (${current.wind_speed_10m} km/h). Potential storm conditions.`; showAlert = true; }
    else if (weatherInfo.alert) { alertMessage = `🌩️ Weather alert: ${weatherInfo.condition}. Stay vigilant for changing conditions.`; showAlert = true; }
    else if (current.relative_humidity_2m > 90 && current.temperature_2m > 25) { alertMessage = `🌡️ High humidity and temperature. Potential for severe weather development.`; showAlert = true; }
    if (showAlert) { alertContainer.innerHTML = alertMessage; alertContainer.style.display = 'block'; }
    else { alertContainer.style.display = 'none'; }
}

function checkWeatherChanges(previousData, currentData) {
    if (!previousData || !currentData) return;

    const prev = previousData.current;
    const curr = currentData.current;
    
    // Check for significant changes
    const tempChange = Math.abs(curr.temperature_2m - prev.temperature_2m);
    const rainChange = Math.abs(curr.rain - prev.rain);
    const windChange = Math.abs(curr.wind_speed_10m - prev.wind_speed_10m);
    const weatherCodeChange = curr.weather_code !== prev.weather_code;

    // Notify of significant changes
    if (tempChange > 3) {
        console.log(`Temperature change detected: ${tempChange}°C`);
    }
    
    if (rainChange > 2) {
        console.log(`Rainfall change detected: ${rainChange} mm/h`);
        // Could trigger notification to user
    }
    
    if (windChange > 10) {
        console.log(`Wind speed change detected: ${windChange} km/h`);
    }
    
    if (weatherCodeChange) {
        console.log(`Weather condition changed from ${prev.weather_code} to ${curr.weather_code}`);
        // Animate the weather card to show change
        animateWeatherChange();
    }
}

function animateWeatherChange() {
    const weatherCard = document.querySelector('.weather-card');
    weatherCard.style.transform = 'scale(1.02)';
    weatherCard.style.boxShadow = '0px 15px 35px rgba(0, 0, 0, 0.3)';
    
    setTimeout(() => {
        weatherCard.style.transform = 'scale(1)';
        weatherCard.style.boxShadow = '0px 8px 25px rgba(0, 0, 0, 0.15)';
    }, 1000);
}

function displayWeatherError() {
    const weatherContainer = document.getElementById('weatherData');
    weatherContainer.innerHTML = `
        <div class="weather-data">
            <p style="color: rgba(255,255,255,0.8); text-align: center;">
                <span class="weather-icon">❌</span> Unable to fetch weather data
            </p>
            <p style="font-size: 14px; color: rgba(255,255,255,0.6); text-align: center;">
                Please check your connection and try again
            </p>
            <button onclick="fetchWeather()" style="background: rgba(255,255,255,0.2); color: white; border: none; padding: 8px 16px; border-radius: 5px; margin-top: 10px; cursor: pointer;">
                Retry
            </button>
        </div>
    `;
}

function updateWeatherStatus(status) {
    const statusIndicator = document.getElementById('weatherStatus');
    if (status === 'online') {
        statusIndicator.style.backgroundColor = '#00ff00';
        statusIndicator.style.boxShadow = '0 0 5px rgba(0, 255, 0, 0.5)';
    } else {
        statusIndicator.style.backgroundColor = '#ff4444';
        statusIndicator.style.boxShadow = '0 0 5px rgba(255, 68, 68, 0.5)';
    }
}

function initializeWeather() {
    fetchWeather();
    if (weatherUpdateInterval) clearInterval(weatherUpdateInterval);
    weatherUpdateInterval = setInterval(() => { fetchWeather(); }, 300000);
    setInterval(() => { if (currentWeatherData && currentWeatherData.current.rain > 1) fetchWeather(); }, 60000);
}

// Toggle mobile menu
function toggleMenu() {
    const navMenu = document.getElementById("navMenu");
    if (navMenu) navMenu.classList.toggle("active");
}

// --- Star Rating System within modal
const stars = document.querySelectorAll('.modal .star');
const ratingFeedback = document.getElementById('ratingFeedback');

stars.forEach((star, index) => {
    star.addEventListener('mouseover', () => {
        if (!feedbackSubmitted) {
            highlightStars(index + 1);
        }
    });

    star.addEventListener('click', () => {
        if (!feedbackSubmitted) {
            currentRating = index + 1;
            setRating(currentRating);
            showRatingFeedback();
        }
    });
});

function highlightStars(rating) {
    stars.forEach((star, index) => {
        if (index < rating) {
            star.classList.add('active');
        } else {
            star.classList.remove('active');
        }
    });
}

function setRating(rating) {
    currentRating = rating;
    highlightStars(rating);
}

function showRatingFeedback() {
    const messages = {
        1: { text: "Thanks for the feedback!", message: "We'll work on improving the dashboard experience." },
        2: { text: "Thanks for the feedback!", message: "We appreciate your input and will make improvements." },
        3: { text: "Thank you for rating us!", message: "We're glad you found the dashboard useful." },
        4: { text: "Great to hear!", message: "We're happy FloodGuard is working well for you." },
        5: { text: "Excellent! Thank you!", message: "We're thrilled you love using FloodGuard for community safety." }
    };

    const feedback = messages[currentRating];
    ratingFeedback.querySelector('.feedback-text').textContent = feedback.text;
    ratingFeedback.querySelector('.feedback-message').textContent = feedback.message;
    ratingFeedback.classList.add('show');
}

function submitFeedback() {
    if (currentRating === 0) {
        showNotification('Please select a star rating before submitting.');
        return;
    }

    // Check if at least one form field is filled
    const form = document.getElementById('feedbackForm');
    const formInputs = form.querySelectorAll('input, select, textarea');
    const isFormFilled = Array.from(formInputs).some(input => input.value.trim() !== '');

    if (!isFormFilled) {
        showNotification('Please fill out at least one feedback question.');
        return;
    }

    feedbackSubmitted = true;
    const submitBtn = document.querySelector('.submit-rating-btn');
    submitBtn.textContent = 'Submitting...';
    submitBtn.disabled = true;

    // Simulate API call
    setTimeout(() => {
        showNotification('Thank you for your valuable feedback! We have received your submission.');
        closeRatingModal();
        resetFormAndRating();
    }, 1500);
}

function showNotification(message) {
    // Placeholder for a more advanced notification system
    alert(message);
}

function resetFormAndRating() {
    currentRating = 0;
    feedbackSubmitted = false;
    highlightStars(0);
    ratingFeedback.classList.remove('show');
    const submitBtn = document.querySelector('.submit-rating-btn');
    submitBtn.textContent = 'Submit Feedback';
    submitBtn.disabled = false;
    
    const form = document.getElementById('feedbackForm');
    form.reset();
}

// Initial placeholders (optional)
['sensor1-last','sensor2-last','sensor3-last'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.textContent.trim()) {
        el.textContent = '--';
    }
});

// --- Public Notifications System ---
let isAdmin = false;

// Function to post notification (admin only)
function postNotification() {
    if (!isAdmin) {
        alert('Only administrators can post notifications.');
        return;
    }

    const type = document.getElementById('notification-type').value;
    const message = document.getElementById('notification-message').value.trim();
    
    if (!message) {
        alert('Please enter a notification message.');
        return;
    }

    // Check if user is authenticated
    if (!auth.currentUser) {
        alert('Please log in to post notifications.');
        return;
    }

    const notification = {
        type: type,
        message: message,
        timestamp: Date.now(),
        author: auth.currentUser.email || 'Admin'
    };

    console.log('Attempting to post notification:', notification);

    // Use the same database reference as sensors
    const notificationsRef = ref(realtimedb, 'notifications');
    
    push(notificationsRef, notification).then(() => {
        // Clear form
        document.getElementById('notification-message').value = '';
        console.log('Notification posted successfully');
        alert('Notification posted successfully!');
    }).catch((error) => {
        console.error('Error posting notification:', error);
        console.error('Database URL:', SENSOR_DB_URL);
        console.error('User:', auth.currentUser?.email);
        
        // More specific error messages
        if (error.code === 'PERMISSION_DENIED') {
            alert('Permission denied. Please check your admin privileges or database rules.');
        } else if (error.code === 'NETWORK_ERROR') {
            alert('Network error. Please check your internet connection.');
        } else {
            alert(`Failed to post notification: ${error.message}`);
        }
    });
}

// Function to load and display notifications
function loadNotifications() {
    const notificationsRef = ref(realtimedb, 'notifications');
    onValue(notificationsRef, (snapshot) => {
        const notifications = snapshot.val();
        const notificationsList = document.getElementById('notifications-list');
        
        if (!notifications || !notificationsList) return;

        // Convert to array and sort by timestamp (newest first)
        const notificationsArray = Object.entries(notifications)
            .map(([key, value]) => ({ id: key, ...value }))
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 5); // Show only latest 5

        // Clear current notifications
        notificationsList.innerHTML = '';

        // Add each notification
        notificationsArray.forEach(notification => {
            const notificationItem = createNotificationElement(notification);
            notificationsList.appendChild(notificationItem);
        });
    });
}

// Function to create notification HTML element
function createNotificationElement(notification) {
    const div = document.createElement('div');
    div.className = 'notification-item';
    
    const typeConfig = {
        info: { color: '#dbeafe', borderColor: '#3b82f6', textColor: '#1e40af', icon: '📘', label: 'INFORMATION' },
        announcement: { color: '#fef3c7', borderColor: '#f59e0b', textColor: '#92400e', icon: '📣', label: 'ANNOUNCEMENT' },
        maintenance: { color: '#f3e8ff', borderColor: '#8b5cf6', textColor: '#6b21a8', icon: '🔧', label: 'MAINTENANCE' },
        emergency: { color: '#fecaca', borderColor: '#ef4444', textColor: '#dc2626', icon: '🚨', label: 'EMERGENCY ALERT' }
    };

    const config = typeConfig[notification.type] || typeConfig.info;
    const timeAgo = getTimeAgo(notification.timestamp);

    div.style.cssText = `
        margin-bottom: 0.75rem; 
        padding: 0.75rem; 
        background: ${config.color}; 
        border-radius: 6px; 
        border-left: 3px solid ${config.borderColor};
    `;

    div.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.25rem;">
            <span style="font-size: 0.8rem; color: ${config.textColor}; font-weight: 500;">${config.icon} ${config.label}</span>
            <span style="font-size: 0.75rem; color: #78716c;">${timeAgo}</span>
        </div>
        <p style="margin: 0; font-size: 0.85rem; line-height: 1.4; color: #1f2937;">${notification.message}</p>
    `;

    return div;
}

// Function to get time ago string
function getTimeAgo(timestamp) {
    const now = Date.now();
    const diffMs = now - timestamp;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return 'Just now';
}

// Test function to verify admin status and database connection
window.testNotificationSystem = function() {
    console.log('=== Notification System Test ===');
    console.log('User authenticated:', !!auth.currentUser);
    console.log('User email:', auth.currentUser?.email);
    console.log('User display name:', auth.currentUser?.displayName);
    console.log('Is admin:', isAdmin);
    console.log('Database URL:', SENSOR_DB_URL);
    
    // Show current user info on page
    const currentUserInfo = `
        User: ${auth.currentUser?.email || 'Not logged in'}
        Display Name: ${auth.currentUser?.displayName || 'Not set'}
        Admin Status: ${isAdmin ? 'YES' : 'NO'}
    `;
    alert(currentUserInfo);
    
    if (auth.currentUser && isAdmin) {
        // Try to write a test notification
        const testNotification = {
            type: 'info',
            message: 'Test notification - system working correctly',
            timestamp: Date.now(),
            author: auth.currentUser.email
        };
        
        const notificationsRef = ref(realtimedb, 'notifications');
        push(notificationsRef, testNotification)
            .then(() => {
                console.log('✅ Test notification posted successfully');
                alert('Test notification posted successfully!');
            })
            .catch((error) => {
                console.error('❌ Test notification failed:', error);
                alert(`Test failed: ${error.message}`);
            });
    } else {
        console.log('❌ Cannot test - user not admin or not authenticated');
        alert('Cannot test - user must be authenticated and have admin privileges');
    }
};

// Function to check current user status (for debugging)
window.checkUserStatus = function() {
    if (auth.currentUser) {
        auth.currentUser.getIdTokenResult().then((result) => {
            const userInfo = `
                Email: ${auth.currentUser.email}
                Display Name: ${auth.currentUser.displayName || 'Not set'}
                Email Verified: ${auth.currentUser.emailVerified}
                Admin: ${result.claims.admin === true}
                Custom Claims: ${JSON.stringify(result.claims)}
            `;
            console.log('Current User Status:', userInfo);
            alert('Current User Status:\n' + userInfo);
        });
    } else {
        alert('No user is currently logged in');
    }
};

// --- Feedback System ---
let selectedRating = 0;

// Show rating modal
window.showRatingModal = function() {
    console.log('showRatingModal function called');
    const modal = document.getElementById('ratingModal');
    console.log('Modal element found:', modal);
    
    if (modal) {
        modal.style.display = 'flex';
        modal.style.alignItems = 'center';
        modal.style.justifyContent = 'center';
        console.log('Modal should now be visible');
    } else {
        console.error('Modal element not found');
        alert('Modal element not found. Please refresh the page.');
    }
};

// Close rating modal
window.closeRatingModal = function() {
    const modal = document.getElementById('ratingModal');
    if (modal) {
        modal.style.display = 'none';
    }
    // Reset form
    selectedRating = 0;
    document.getElementById('feedbackForm').reset();
    updateStarDisplay();
};

// Handle star rating clicks
document.addEventListener('DOMContentLoaded', function() {
    const stars = document.querySelectorAll('.star');
    stars.forEach(star => {
        star.addEventListener('click', function() {
            selectedRating = parseInt(this.getAttribute('data-rating'));
            updateStarDisplay();
        });
    });
});

// Update star display based on selected rating
function updateStarDisplay() {
    const stars = document.querySelectorAll('.star');
    stars.forEach((star, index) => {
        if (index < selectedRating) {
            star.style.color = '#f59e0b';
        } else {
            star.style.color = '#d1d5db';
        }
    });
}

// Submit feedback
window.submitFeedback = function() {
    if (!auth.currentUser) {
        alert('Please log in to submit feedback');
        return;
    }

    if (selectedRating === 0) {
        alert('Please select a star rating');
        return;
    }

    const feedbackForm = document.getElementById('feedbackForm');
    const formData = new FormData(feedbackForm);
    
    const feedback = {
        rating: selectedRating,
        easeOfUse: formData.get('easeOfUse') || '',
        mostUsefulFeature: formData.get('mostUsefulFeature') || '',
        improvements: formData.get('improvements') || '',
        email: formData.get('email') || '',
        userEmail: auth.currentUser.email,
        userName: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
        timestamp: Date.now(),
        date: new Date().toISOString()
    };

    // Validate required fields
    if (!feedback.easeOfUse) {
        alert('Please answer how easy it was to find information');
        return;
    }

    console.log('Submitting feedback:', feedback);

    // Push to Firebase Realtime Database
    const feedbackRef = ref(realtimedb, 'feedback');
    push(feedbackRef, feedback).then(() => {
        alert('Thank you for your feedback! Your input helps us improve FloodGuard.');
        closeRatingModal();
    }).catch((error) => {
        console.error('Error submitting feedback:', error);
        alert('Failed to submit feedback. Please try again.');
    });
};

// Test function to verify JavaScript is working
window.testFeedbackButton = function() {
    alert('JavaScript is working! The feedback button should work now.');
};

// Make functions available globally
window.postNotification = postNotification;
