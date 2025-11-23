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

// Form validation and submission
function saveProfile(event) {
    event.preventDefault();

    const user = firebase.auth().currentUser;

    if (user) {
        const db = firebase.firestore();

        const fullName = document.getElementById('fullName').value;
        const email = document.getElementById('email').value;
        const phone = document.getElementById('phone').value;
        const alternatePhone = document.getElementById('alternatePhone').value;
        const emergencyContact = document.getElementById('emergencyContact').value;
        
        // Get barangay preferences
        const primaryBarangay = document.getElementById('primaryBarangay').value;
        const additionalAreas = [];
        const checkboxes = document.querySelectorAll('input[name="additionalAreas"]:checked');
        checkboxes.forEach(checkbox => {
            additionalAreas.push(checkbox.value);
        });

        // Update the user's display name in Firebase Auth
        user.updateProfile({
            displayName: fullName
        }).then(() => {
            // Then, save the contact info and barangay preferences to Firestore
            db.collection('userContacts').doc(user.uid).set({
                fullName: fullName,
                email: email,
                phone: phone,
                alternatePhone: alternatePhone,
                emergencyContact: emergencyContact,
                primaryBarangay: primaryBarangay,
                additionalAreas: additionalAreas,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true })
            .then(() => {
                console.log("Profile and contact information saved successfully!");
                document.getElementById('displayName').textContent = fullName;
                document.getElementById('userDisplayName').innerHTML = `Welcome <br> ${fullName}`;
                const successMessage = document.getElementById('successMessage');
                successMessage.style.display = 'block';
                setTimeout(() => {
                    successMessage.style.display = 'none';
                }, 3000);
            })
            .catch((error) => {
                console.error("Error saving contact information: ", error);
            });
        }).catch((error) => {
            console.error("Error updating profile: ", error);
        });
    } else {
        console.log("No user is logged in.");
    }

    return false;
}

function changePassword() {
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (!newPassword || !currentPassword) {
        alert("Please enter your current password and a new password.");
        return;
    }

    if (newPassword !== confirmPassword) {
        alert("New passwords do not match.");
        return;
    }

    const user = firebase.auth().currentUser;
    const credential = firebase.auth.EmailAuthProvider.credential(user.email, currentPassword);

    user.reauthenticateWithCredential(credential).then(() => {
        return user.updatePassword(newPassword);
    }).then(() => {
        alert("Password updated successfully!");
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
    }).catch((error) => {
        console.error("Error updating password: ", error);
        alert("Error updating password: " + error.message);
    });
}

// Reset form to original values
function resetForm() {
    if (confirm('Are you sure you want to reset all changes? This will restore the original values.')) {
        document.getElementById('profileForm').reset();
        
        // Reset specific values
        document.getElementById('firstName').value = 'Ernest';
        document.getElementById('lastName').value = 'Lazatin';
        document.getElementById('middleName').value = 'Santos';
        document.getElementById('email').value = 'ernest.lazatin@example.com';
        document.getElementById('phone').value = '+63 917 123 4567';
        document.getElementById('streetAddress').value = '123 Sampaguita Street';
        document.getElementById('barangay').value = 'Colgante';
        document.getElementById('municipality').value = 'Apalit';
        document.getElementById('province').value = 'Pampanga';
        document.getElementById('zipCode').value = '2016';
        document.getElementById('bio').value = 'Dedicated community leader serving Barangay Colgante for over 10 years. Committed to ensuring the safety and welfare of all residents through effective flood monitoring and emergency response coordination.';
        
        // Reset display name
        document.getElementById('displayName').textContent = 'Ernest Lazatin';
        
        // Clear password fields
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        
        // Reset border colors
        const inputs = document.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            input.style.borderColor = '#e5e7eb';
        });
    }
}

// Photo upload functionality
function uploadPhoto() {
 document.getElementById('photoInput').click();
}

function previewPhoto(input) {
 if (input.files && input.files[0]) {
     const reader = new FileReader();
     reader.onload = function(e) {
         document.getElementById('profileImage').src = e.target.result;
     };
     reader.readAsDataURL(input.files[0]);
 }
}

// Logout function
function logout() {
 if (confirm('Are you sure you want to logout? Any unsaved changes will be lost.')) {
     window.location.href = 'index.html';
 }
}

// Real-time validation
document.addEventListener('DOMContentLoaded', function() {
 // Email validation
 const emailField = document.getElementById('email');
 emailField.addEventListener('blur', function() {
     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
     if (this.value && !emailRegex.test(this.value)) {
         this.style.borderColor = '#ef4444';
     } else {
         this.style.borderColor = '#e5e7eb';
     }
 });

 // Phone validation
 const phoneField = document.getElementById('phone');
 phoneField.addEventListener('blur', function() {
     const phoneRegex = /^(\+63|0)?[0-9]{10}$/;
     if (this.value && !phoneRegex.test(this.value.replace(/\s/g, ''))) {
         this.style.borderColor = '#ef4444';
     } else {
         this.style.borderColor = '#e5e7eb';
     }
 });

 // Password strength indicator
 const newPasswordField = document.getElementById('newPassword');
 newPasswordField.addEventListener('input', function() {
     const password = this.value;
     const confirmField = document.getElementById('confirmPassword');
     
     // Simple password strength check
     if (password.length > 0 && password.length < 8) {
         this.style.borderColor = '#ef4444';
     } else if (password.length >= 8) {
         this.style.borderColor = '#10b981';
     }

     // Check password confirmation
     if (confirmField.value && password !== confirmField.value) {
         confirmField.style.borderColor = '#ef4444';
     } else if (confirmField.value && password === confirmField.value) {
         confirmField.style.borderColor = '#10b981';
     }
 });

 // Confirm password validation
 const confirmPasswordField = document.getElementById('confirmPassword');
 confirmPasswordField.addEventListener('input', function() {
     const newPassword = document.getElementById('newPassword').value;
     if (this.value && newPassword !== this.value) {
         this.style.borderColor = '#ef4444';
     } else if (this.value && newPassword === this.value) {
         this.style.borderColor = '#10b981';
     }
 });

 // Auto-save feature (simulate)
 let saveTimeout;
 const formInputs = document.querySelectorAll('input, select, textarea');
 formInputs.forEach(input => {
     if (input.type !== 'password' && input.type !== 'file') {
         input.addEventListener('input', function() {
             clearTimeout(saveTimeout);
             saveTimeout = setTimeout(() => {
                 // In a real application, this would auto-save to the server
                 console.log('Auto-saving changes...');
             }, 2000);
         });
     }
 });
});

// Navbar mobile responsiveness
function toggleMobileMenu() {
 const navMenu = document.querySelector('.nav-menu');
 navMenu.classList.toggle('mobile-active');
}

// Form navigation warning
let formChanged = false;
document.getElementById('profileForm').addEventListener('input', function() {
 formChanged = true;
});

window.addEventListener('beforeunload', function(e) {
 if (formChanged) {
     e.preventDefault();
     e.returnValue = '';
     return 'You have unsaved changes. Are you sure you want to leave?';
 }
});