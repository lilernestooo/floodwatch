import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-database.js";
import { app } from '/js/firebase-config.js';

// Initialize Firebase services
const auth = getAuth(app);
const realtimedb = getDatabase(app, 'https://floodguardv3-default-rtdb.firebaseio.com');

let allFeedback = [];
let filteredFeedback = [];
let isAdmin = false;

// Authentication check
auth.onAuthStateChanged((user) => {
    if (user) {
        // Check if user is admin
        user.getIdTokenResult().then((idTokenResult) => {
            isAdmin = idTokenResult.claims.admin === true;
            
            if (isAdmin) {
                console.log("Admin access granted");
                loadFeedbackData();
            } else {
                console.log("Access denied - not an admin");
                alert("Access denied. This page is for administrators only.");
                window.location.href = '/index.html';
            }
        }).catch((error) => {
            console.error('Error checking admin status:', error);
            alert("Error verifying admin status. Redirecting to dashboard.");
            window.location.href = '/index.html';
        });
    } else {
        console.log("User not authenticated");
        alert("Please log in to access this page.");
        window.location.href = '/auth/auth.html';
    }
});

// Load feedback data from Firebase
function loadFeedbackData() {
    const feedbackRef = ref(realtimedb, 'feedback');
    onValue(feedbackRef, (snapshot) => {
        const feedbackData = snapshot.val();
        
        if (feedbackData) {
            // Convert to array and sort by timestamp (newest first)
            allFeedback = Object.entries(feedbackData)
                .map(([key, value]) => ({ id: key, ...value }))
                .sort((a, b) => b.timestamp - a.timestamp);
            
            console.log(`Loaded ${allFeedback.length} feedback entries`);
            
            filteredFeedback = [...allFeedback];
            updateFeedbackStats();
            displayFeedback(filteredFeedback);
        } else {
            console.log("No feedback data found");
            allFeedback = [];
            filteredFeedback = [];
            updateFeedbackStats();
            displayNoFeedback();
        }
    }, (error) => {
        console.error("Error loading feedback:", error);
        document.getElementById('feedbackList').innerHTML = `
            <div class="no-feedback">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Error loading feedback data. Please try again later.</p>
            </div>
        `;
    });
}

// Update feedback statistics
function updateFeedbackStats() {
    const total = allFeedback.length;
    
    // Calculate average rating
    let averageRating = 0;
    if (total > 0) {
        const totalRating = allFeedback.reduce((sum, feedback) => sum + feedback.rating, 0);
        averageRating = (totalRating / total).toFixed(1);
    }
    
    // Calculate this week's feedback
    const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    const thisWeekCount = allFeedback.filter(feedback => feedback.timestamp > oneWeekAgo).length;
    
    // Calculate this month's feedback
    const oneMonthAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const thisMonthCount = allFeedback.filter(feedback => feedback.timestamp > oneMonthAgo).length;
    
    // Update UI
    document.getElementById('totalFeedback').textContent = total;
    document.getElementById('averageRating').textContent = total > 0 ? `${averageRating}★` : '--';
    document.getElementById('thisWeekFeedback').textContent = thisWeekCount;
    document.getElementById('thisMonthFeedback').textContent = thisMonthCount;
}

// Display feedback items
function displayFeedback(feedbackArray) {
    const feedbackList = document.getElementById('feedbackList');
    
    if (feedbackArray.length === 0) {
        displayNoFeedback();
        return;
    }
    
    const feedbackHTML = feedbackArray.map(feedback => createFeedbackHTML(feedback)).join('');
    feedbackList.innerHTML = feedbackHTML;
}

// Create HTML for a single feedback item
function createFeedbackHTML(feedback) {
    const date = new Date(feedback.timestamp).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    const stars = '★'.repeat(feedback.rating) + '☆'.repeat(5 - feedback.rating);
    
    return `
        <div class="feedback-item rating-${feedback.rating}">
            <div class="feedback-header">
                <div class="feedback-user">
                    <i class="fas fa-user"></i> ${feedback.userName || 'Anonymous User'}
                    ${feedback.userEmail ? `<span style="color: #6b7280; font-weight: normal;"> (${feedback.userEmail})</span>` : ''}
                </div>
                <div class="feedback-rating">
                    <span class="rating-stars">${stars}</span>
                    <span style="margin-left: 0.5rem; font-weight: 600;">${feedback.rating}/5</span>
                </div>
            </div>
            
            <div class="feedback-date">
                <i class="fas fa-clock"></i> ${date}
            </div>
            
            <div class="feedback-details">
                ${feedback.easeOfUse ? `
                    <div class="feedback-field">
                        <div class="field-label">Ease of Use</div>
                        <div class="field-value">${formatEaseOfUse(feedback.easeOfUse)}</div>
                    </div>
                ` : ''}
                
                ${feedback.mostUsefulFeature ? `
                    <div class="feedback-field">
                        <div class="field-label">Most Useful Feature</div>
                        <div class="field-value">${feedback.mostUsefulFeature}</div>
                    </div>
                ` : ''}
                
                ${feedback.improvements ? `
                    <div class="feedback-field">
                        <div class="field-label">Suggested Improvements</div>
                        <div class="field-value">${feedback.improvements}</div>
                    </div>
                ` : ''}
                
                ${feedback.email ? `
                    <div class="feedback-field">
                        <div class="field-label">Contact Email</div>
                        <div class="field-value">
                            <a href="mailto:${feedback.email}" style="color: #3b82f6;">${feedback.email}</a>
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

// Format ease of use values
function formatEaseOfUse(value) {
    const formats = {
        'very-easy': 'Very Easy 😄',
        'easy': 'Easy 🙂',
        'neutral': 'Neutral 😐',
        'difficult': 'Difficult 😕',
        'very-difficult': 'Very Difficult 😰'
    };
    return formats[value] || value;
}

// Display message when no feedback is available
function displayNoFeedback() {
    const feedbackList = document.getElementById('feedbackList');
    feedbackList.innerHTML = `
        <div class="no-feedback">
            <i class="fas fa-comment-slash" style="font-size: 3rem; margin-bottom: 1rem; color: #d1d5db;"></i>
            <p>No feedback available yet.</p>
            <p style="color: #9ca3af;">Feedback will appear here once users start submitting their reviews.</p>
        </div>
    `;
}

// Filter feedback based on selected criteria
window.filterFeedback = function() {
    const ratingFilter = document.getElementById('ratingFilter').value;
    const timeFilter = document.getElementById('timeFilter').value;
    
    filteredFeedback = [...allFeedback];
    
    // Filter by rating
    if (ratingFilter) {
        filteredFeedback = filteredFeedback.filter(feedback => 
            feedback.rating === parseInt(ratingFilter)
        );
    }
    
    // Filter by time period
    if (timeFilter) {
        const now = Date.now();
        let timeLimit;
        
        switch (timeFilter) {
            case 'today':
                timeLimit = now - (24 * 60 * 60 * 1000);
                break;
            case 'week':
                timeLimit = now - (7 * 24 * 60 * 60 * 1000);
                break;
            case 'month':
                timeLimit = now - (30 * 24 * 60 * 60 * 1000);
                break;
            default:
                timeLimit = 0;
        }
        
        filteredFeedback = filteredFeedback.filter(feedback => 
            feedback.timestamp > timeLimit
        );
    }
    
    displayFeedback(filteredFeedback);
};

// Export feedback to CSV
window.exportFeedback = function() {
    if (filteredFeedback.length === 0) {
        alert('No feedback data to export');
        return;
    }
    
    const csvHeaders = ['Date', 'User', 'Email', 'Rating', 'Ease of Use', 'Most Useful Feature', 'Improvements', 'Contact Email'];
    const csvData = filteredFeedback.map(feedback => {
        const date = new Date(feedback.timestamp).toLocaleDateString();
        return [
            date,
            feedback.userName || 'Anonymous',
            feedback.userEmail || '',
            feedback.rating,
            formatEaseOfUse(feedback.easeOfUse || ''),
            feedback.mostUsefulFeature || '',
            feedback.improvements || '',
            feedback.email || ''
        ];
    });
    
    const csvContent = [csvHeaders, ...csvData]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `floodguard-feedback-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// Logout function
window.logout = function() {
    if (confirm('Are you sure you want to logout?')) {
        signOut(auth).then(() => {
            window.location.href = '/auth/auth.html';
        }).catch((error) => {
            console.error('Logout error:', error);
            alert('Error logging out. Please try again.');
        });
    }
};

// Mobile menu toggle function
window.toggleMenu = function() {
    const navMenu = document.getElementById('navMenu');
    if (navMenu) {
        navMenu.classList.toggle('active');
    }
};

// Initialize dropdown functionality when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Profile dropdown toggle
    const profileToggle = document.querySelector('.profile-link-toggle');
    const profileMenu = document.querySelector('.profile-dropdown-menu');
    
    if (profileToggle && profileMenu) {
        profileToggle.addEventListener('click', function(e) {
            e.preventDefault();
            profileMenu.classList.toggle('show');
        });
        
        // Close dropdown when clicking outside
        document.addEventListener('click', function(e) {
            if (!profileToggle.contains(e.target) && !profileMenu.contains(e.target)) {
                profileMenu.classList.remove('show');
            }
        });
    }
});