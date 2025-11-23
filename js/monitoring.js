    function labelsFor10min(points = 4) {
        const now = new Date();
        const labels = [];
        for (let i = points - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 2.5 * 60 * 1000);
            labels.push(d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'));
        }
        return labels;
    }

    function labelsFor30min(points = 6) {
        const now = new Date();
        const labels = [];
        for (let i = points - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 5 * 60 * 1000);
            labels.push(d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0'));
        }
        return labels;
    }
(function() {
    // --- Utilities: random-walk generator for smooth realistic values ---
    function generateRandomWalk(start, points, step, min, max) {
        const arr = [start];
        for (let i = 1; i < points; i++) {
            // small random step biased by previous trend
            const change = (Math.random() - 0.45) * step;
            let next = arr[i-1] + change;
            // gently clamp
            if (next < min) next = min + Math.random() * (step/2);
            if (next > max) next = max - Math.random() * (step/2);
            arr.push(parseFloat(next.toFixed(2)));
        }
        return arr;
    }

    // --- Label builders ---
    function labelsForHourly(hours = 12) {
        const now = new Date();
        const labels = [];
        for (let i = hours - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 60 * 60 * 1000);
            labels.push(d.getHours().toString().padStart(2, '0') + ':00');
        }
        return labels;
    }

    function labelsFor24h() {
        const now = new Date();
        const labels = [];
        for (let i = 23; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 60 * 60 * 1000);
            labels.push(d.getHours().toString().padStart(2, '0') + ':00');
        }
        return labels;
    }

    function labelsForMonth(days = 30) {
        const labels = [];
        const now = new Date();
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
            labels.push((d.getMonth()+1) + '/' + d.getDate());
        }
        return labels;
    }

    function labelsForYear() {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        // show last 12 months ending this month
        const now = new Date();
        const labels = [];
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            labels.push(months[d.getMonth()] + ' ' + d.getFullYear().toString().slice(-2));
        }
        return labels;
    }

    // --- Data generators (realistic ranges for flood monitoring) ---
    // Baseline depends on the type of sensor. We'll use ~1.4m baseline for 24h,
    // slightly more variability on month, and seasonal shift for year.
    function dataForRange(range) {
        if (range === '10min') {
            // 4 points, last 10 minutes, every 2.5 min - More realistic baseline around 1.74ft (53cm)
            const start = 1.74 + (Math.random()-0.5)*0.2; // Around 53cm ± 6cm variation
            return generateRandomWalk(start, 4, 0.05, 1.2, 2.5);
        } else if (range === '30min') {
            // 6 points, last 30 minutes, every 5 min - More realistic baseline around 1.74ft (53cm)
            const start = 1.74 + (Math.random()-0.5)*0.3; // Around 53cm ± 10cm variation
            return generateRandomWalk(start, 6, 0.08, 1.0, 3.0);
        } else if (range === 'hourly') {
            const start = 1.74 + (Math.random()-0.5)*0.4; // Around 53cm ± 12cm variation
            return generateRandomWalk(start, 12, 0.12, 1.0, 3.5);
        } else if (range === '24h') {
            const start = 1.74 + (Math.random()-0.5)*0.5; // Around 53cm ± 15cm variation
            return generateRandomWalk(start, 24, 0.15, 0.8, 4.0);
        } else if (range === 'month') {
            const start = 1.74 + (Math.random()-0.5)*0.8; // Around 53cm ± 25cm variation
            return generateRandomWalk(start, 30, 0.20, 0.5, 5.0);
        } else if (range === 'year') {
            const start = 1.74 + (Math.random()-0.5)*1.2; // Around 53cm ± 35cm variation
            return generateRandomWalk(start, 12, 0.30, 0.3, 6.0);
        }
        return [];
    }

    // --- Chart initialization for three sensors ---
    function createGradient(ctx, canvas) {
        const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
        g.addColorStop(0, 'rgba(30,144,255,0.18)');
        g.addColorStop(0.6, 'rgba(77,184,255,0.08)');
        g.addColorStop(1, 'rgba(8,47,73,0)');
        return g;
    }

    function buildChart(canvasId, labels, data) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');
        const dataset = {
            label: 'Water Level (ft)',
            data: data,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: 3.5,
            pointHoverRadius: 6,
            fill: true,
            backgroundColor: createGradient(ctx, canvas),
            borderColor: '#0ea5e9',
            pointBackgroundColor: '#0369a1'
        };
        const cfg = {
            type: 'line',
            data: {
                labels: labels,
                datasets: [dataset]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: '#374151', maxRotation: 0, autoSkip: true, maxTicksLimit: 12 }
                    },
                    y: {
                        beginAtZero: false,
                        ticks: { callback: v => v + ' ft', color: '#374151' },
                        grid: { color: 'rgba(15,23,42,0.06)' },
                        suggestedMin: 0,
                        suggestedMax: 7
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: { label: ctx => ' ' + ctx.parsed.y.toFixed(2) + ' ft' },
                        titleColor: '#0f172a', bodyColor: '#0f172a', backgroundColor: '#fff', borderColor: 'rgba(15,23,42,0.06)', borderWidth: 1, padding: 10
                    }
                },
                interaction: { mode: 'index', intersect: false },
                animation: { duration: 600, easing: 'easeOutQuad' }
            }
        };
        if (window[canvasId + 'Chart']) {
            window[canvasId + 'Chart'].destroy();
        }
        canvas.style.height = '360px';
        window[canvasId + 'Chart'] = new Chart(ctx, cfg);
    }

    function updateChartForRange(sensorNum, range) {
        let labels, data;
        if (range === '10min') {
            labels = labelsFor10min(4);
            data = dataForRange('10min');
        } else if (range === '30min') {
            labels = labelsFor30min(6);
            data = dataForRange('30min');
        } else if (range === 'hourly') {
            labels = labelsForHourly(12);
            data = dataForRange('hourly');
        } else if (range === '24h') {
            labels = labelsFor24h();
            data = dataForRange('24h');
        } else if (range === 'month') {
            labels = labelsForMonth(30);
            data = dataForRange('month');
        } else if (range === 'year') {
            labels = labelsForYear();
            data = dataForRange('year');
        } else {
            labels = labelsFor24h();
            data = dataForRange('24h');
        }
        buildChart('waterLevelChart' + sensorNum, labels, data);
        updateLastUpdate(sensorNum);
    }

    function updateLastUpdate(sensorNum) {
        const now = new Date();
        const options = { timeZone: 'Asia/Manila', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' };
        document.getElementById('lastUpdate' + sensorNum).textContent = now.toLocaleString('en-PH', options);
    }

    function refreshChartDataPreserveLabels(sensorNum) {
        const chart = window['waterLevelChart' + sensorNum + 'Chart'];
        const canvas = document.getElementById('waterLevelChart' + sensorNum);
        const ctx = canvas.getContext('2d');
        if (!chart) return;
        const old = chart.data.datasets[0].data.slice();
        const stepped = old.map((v) => {
            const delta = (Math.random() - 0.48) * 0.08;
            let nv = parseFloat((v + delta).toFixed(2));
            if (nv < 0) nv = 0.0;
            return nv;
        });
        chart.data.datasets[0].data = stepped;
        chart.data.datasets[0].backgroundColor = createGradient(ctx, canvas);
        chart.update();
        updateLastUpdate(sensorNum);
    }

    // --- Initialize all three charts ---
    ['1','2','3'].forEach(sensorNum => {
        updateChartForRange(sensorNum, '24h');
        updateLastUpdate(sensorNum);
        const rangeSelect = document.getElementById('rangeSelect' + sensorNum);
        rangeSelect.addEventListener('change', function() {
            updateChartForRange(sensorNum, this.value);
        });
        rangeSelect.addEventListener('keyup', function(e) {
            if (e.key === 'Enter') {
                updateChartForRange(sensorNum, this.value);
            }
        });
        setInterval(() => refreshChartDataPreserveLabels(sensorNum), 5000);
        setInterval(() => updateLastUpdate(sensorNum), 1000);
        window.addEventListener('resize', () => {
            const chart = window['waterLevelChart' + sensorNum + 'Chart'];
            const canvas = document.getElementById('waterLevelChart' + sensorNum);
            const ctx = canvas.getContext('2d');
            if (chart) {
                chart.data.datasets[0].backgroundColor = createGradient(ctx, canvas);
                chart.update('none');
            }
        });
    });
})();
// --- Firebase Real-Time Integration ---
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-database.js";
import { app } from '/js/firebase-config.js';
const SENSOR_DB_URL = 'https://floodguardv3-default-rtdb.firebaseio.com'; // align with index.js for now
const realtimeDB = getDatabase(app, SENSOR_DB_URL);

// Make light control available before any realtime callbacks fire
function updateSensorLights(sensorId, status) {
    const yellow = document.getElementById(sensorId + 'Yellow');
    const orange = document.getElementById(sensorId + 'Orange');
    const red = document.getElementById(sensorId + 'Red');
    
    // Clear all lights first
    if (yellow) yellow.classList.remove('active');
    if (orange) orange.classList.remove('active');
    if (red) red.classList.remove('active');
    
    if (!status) return; // nothing to light up
    
    // New 3-level warning system:
    if (status === 'Warning') {
        // Yellow = Warning level
        if (yellow) yellow.classList.add('active');
    } else if (status === 'Critical') {
        // Orange = Critical level
        if (orange) orange.classList.add('active');
    } else if (status === 'Danger') {
        // Red = Danger level (highest)
        if (red) red.classList.add('active');
    }
    // Safe/Standby = no lights (all off)
}

const sensorRefs = {
    sensor1: ref(realtimeDB, 'sensors/sensor1'),
    sensor2: ref(realtimeDB, 'sensors/sensor2'),
    sensor3: ref(realtimeDB, 'sensors/sensor3')
};

function applyLiveValue(sensorId, data){
    if(!data) return;
    const cm = parseFloat(data.water_level); // DB sends cm
    if(!isNaN(cm)) {
        const feetVal = (cm / 30.48).toFixed(2); // convert to feet (1 foot = 30.48 cm)
        const formatted = feetVal.replace('.', ' . ') + 'ft'; // stylistic spacing like screenshot
        const displayEl = document.getElementById(sensorId+'Display');
        if(displayEl) {
            displayEl.classList.remove('status-safe','status-warning','status-critical','status-danger','status-standby');
            // Just show the live feet (no status text) as requested
            displayEl.textContent = formatted;
            const status = data.status || 'Safe';
            if (status === 'Danger') displayEl.classList.add('status-danger');
            else if (status === 'Critical') displayEl.classList.add('status-critical');
            else if (status === 'Warning') displayEl.classList.add('status-warning');
            else if (status === 'Standby') displayEl.classList.add('status-standby');
            else displayEl.classList.add('status-safe');
        }
        // Update lights purely based on device-provided status (no thresholds)
        updateSensorLights(sensorId, data.status);
    }
}

Object.entries(sensorRefs).forEach(([id, r])=>{
    onValue(r, snap=>{
        const val = snap.val();
        console.log('[Monitoring] Live', id, val);
        applyLiveValue(id, val);
    });
});
        document.addEventListener('DOMContentLoaded', () => {
            // Profile dropdown functionality
            const profileDropdown = document.querySelector('.profile-dropdown-container');
            const dropdownMenu = document.querySelector('.profile-dropdown-menu');

            if (profileDropdown && dropdownMenu) {
                profileDropdown.addEventListener('click', (event) => {
                    event.stopPropagation();
                    dropdownMenu.classList.toggle('show');
                });

                window.onclick = function(event) {
                    if (!event.target.closest('.profile-dropdown-container')) {
                        if (dropdownMenu.classList.contains('show')) {
                            dropdownMenu.classList.remove('show');
                        }
                    }
                }
            }

            // Live data simulation
            function updateTime() {
                const now = new Date();
                document.getElementById('currentTime').textContent = 
                    'Last Updated: ' + now.toLocaleString('en-PH', {
                        timeZone: 'Asia/Manila',
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                    });
                document.getElementById('lastUpdate').textContent = now.toLocaleTimeString('en-PH', {
                    timeZone: 'Asia/Manila'
                });
            }

            function generateRealisticData() {
                // Main dashboard metrics (simulated)
                const waterLevel = 1.45 + (Math.random() - 0.5) * 0.3; // River Water Level
                const rainfall = 12.3 + (Math.random() - 0.5) * 8;
                const temperature = 28.5 + (Math.random() - 0.5) * 4;
                const windSpeed = 15.2 + (Math.random() - 0.5) * 10;
                
                // Update warning status based on river water level
                const statusDot = document.getElementById('statusDot');
                const statusText = document.getElementById('statusText');
                
                if (statusDot && statusText) {
                    if (waterLevel < 2.0) {
                        statusDot.className = 'status-dot green';
                        statusText.textContent = 'System Operational - Normal Conditions';
                    } else if (waterLevel < 3.5) {
                        statusDot.className = 'status-dot orange';
                        statusText.textContent = 'Warning Level - Elevated Water Detected';
                    } else {
                        statusDot.className = 'status-dot red';
                        statusText.textContent = 'Critical Alert - Immediate Response Required';
                    }
                }
                
                // Update main metrics
                if (document.getElementById('waterLevel')) document.getElementById('waterLevel').textContent = waterLevel.toFixed(2) + 'm';
                if (document.getElementById('rainfall')) document.getElementById('rainfall').textContent = rainfall.toFixed(1) + 'mm/h';
                if (document.getElementById('temperature')) document.getElementById('temperature').textContent = temperature.toFixed(1) + '°C';
                if (document.getElementById('windSpeed')) document.getElementById('windSpeed').textContent = windSpeed.toFixed(1) + ' km/h';
            }

            // Professional Sensor Data Updates
            // Removed simulated sensor data generation: now purely using live Firebase readings

            // updateSensorLights moved to top-level earlier for realtime usage

            // Add interactive effects to sensor panels
            function initializeSensorInteractivity() {
                document.querySelectorAll('.sensor-panel').forEach(panel => {
                    panel.addEventListener('mouseenter', function() {
                        this.style.transform = 'translateY(-3px)';
                        this.style.boxShadow = '0 8px 25px rgba(59, 130, 246, 0.15)';
                    });
                    
                    panel.addEventListener('mouseleave', function() {
                        this.style.transform = 'translateY(0)';
                        this.style.boxShadow = 'none';
                    });
                });
                
                // Add click effect to warning lights
                document.querySelectorAll('.light-bulb').forEach(bulb => {
                    bulb.addEventListener('click', function() {
                        // Add a temporary pulse effect
                        this.style.transform = 'scale(1.1)';
                        setTimeout(() => {
                            this.style.transform = 'scale(1)';
                        }, 200);
                    });
                });
            }

            // Initialize and update data
            updateTime();
            generateRealisticData();
            // Removed call to updateSensorData (no longer needed)
            initializeSensorInteractivity();
            
            // Update time every second
            setInterval(updateTime, 1000);
            
            // Update main sensor data every 5 seconds
            setInterval(generateRealisticData, 5000);
            
            // Removed interval that updated fake sensor data
            
            // Add some interactive effects to monitoring cards
            document.querySelectorAll('.monitoring-card').forEach(card => {
                card.addEventListener('mouseenter', function() {
                    this.style.background = 'rgba(255, 255, 255, 1)';
                });
                card.addEventListener('mouseleave', function() {
                    this.style.background = 'rgba(255, 255, 255, 0.95)';
                });
            });
        });