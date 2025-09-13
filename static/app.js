// static/app.js
let menuDesignerData = {};
document.addEventListener('DOMContentLoaded', function () {
    // Check if user is already logged in (e.g., via a session)
    // For now, we always show the login page on load.
    // A more advanced version would check a session status API.
    setupStarRating();
});

function togglePassword() {
    const passwordField = document.getElementById('loginPassword');
    const toggleIcon = document.querySelector('.password-toggle i');
    if (passwordField.type === 'password') {
        passwordField.type = 'text';
        toggleIcon.classList.remove('fa-eye');
        toggleIcon.classList.add('fa-eye-slash');
    } else {
        passwordField.type = 'password';
        toggleIcon.classList.remove('fa-eye-slash');
        toggleIcon.classList.add('fa-eye');
    }
}

async function login(userType) {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const response = await fetch('/api/login/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username: email, password: password, userType: userType }),
        credentials: 'include'
    });

    const data = await response.json();

    if (data.success) {
        document.getElementById('loginPage').classList.add('hidden');
        if (data.role === 'student') {
            document.getElementById('studentDashboard').classList.remove('hidden');
            loadStudentDashboard();
        } else if (data.role === 'manager') {
            document.getElementById('managerDashboard').classList.remove('hidden');
            loadManagerDashboard();
        }
        const profileResponse = await fetch('/api/manager/profile/', { credentials: 'include' });
        if (profileResponse.ok) {
            const profileData = await profileResponse.json();
            document.getElementById('managerName').textContent = profileData.name;
        }
    } else {
        alert('Login failed: ' + data.message);
    }
}

async function logout() {
    await fetch('/api/logout/');
    window.location.reload(); // Reload the page to go back to login
}

async function loadStudentDashboard() {
    const response = await fetch('/api/student/dashboard/', { credentials: 'include' });
    if (!response.ok) {
        alert('Failed to load dashboard data.');
        return;
    }
    const data = await response.json();

    document.getElementById('studentName').textContent = data.studentName;
    document.querySelector('.meals-card .date').textContent = data.todayMenu.date;

    // Populate Breakfast
    const breakfastSection = document.getElementById('breakfast');
    breakfastSection.querySelector('.dish-name').textContent = data.todayMenu.breakfast.name;
    updateMealStatusUI('breakfast', data.todayMenu.breakfast.status);

    // Populate Lunch
    const lunchSection = document.getElementById('lunch');
    lunchSection.querySelector('.dish-name').textContent = data.todayMenu.lunch.name;
    updateMealStatusUI('lunch', data.todayMenu.lunch.status);

    // Populate Dinner
    const dinnerSection = document.getElementById('dinner');
    dinnerSection.querySelector('.dish-name').textContent = data.todayMenu.dinner.name;
    updateMealStatusUI('dinner', data.todayMenu.dinner.status);

    // Populate Rewards
    document.querySelector('.points-count').textContent = data.rewards.points;
    // --- START OF NEW CODE ---
    // Populate the feedback form with today's meal data
    const feedbackCard = document.querySelector('#feedbackView .feedback-item');
    if (feedbackCard && data.todayMenu.breakfast.id) {
        feedbackCard.setAttribute('data-meal-id', data.todayMenu.breakfast.id);
        feedbackCard.querySelector('h4').textContent = `Breakfast - ${data.todayMenu.breakfast.name}`;
    }
    // You can add more logic here to create feedback cards for lunch and dinner too
    // --- END OF NEW CODE ---
}

async function toggleMealStatus(mealType) {
    const response = await fetch('/api/student/toggle-meal/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mealType: mealType }),
        credentials: 'include' // Add this line
    });
    const data = await response.json();
    if (data.success) {
        updateMealStatusUI(mealType, data.newStatus);
    } else {
        alert('Failed to update status.');
    }
}

function updateMealStatusUI(mealType, status) {
    const mealSection = document.getElementById(mealType);
    const statusBadge = mealSection.querySelector('.status-badge');
    const actionButton = mealSection.querySelector('.skip-btn');

    statusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    statusBadge.className = `status-badge ${status}`; // Assumes CSS classes 'attending' and 'skipped'

    actionButton.textContent = (status === 'attending') ? 'Skip' : 'Attend';
}


// Replace your old loadManagerDashboard function with this one

let headcountChart = null; // Make sure this is defined globally if it's not already

async function loadManagerDashboard() {
    try {
        console.log("Attempting to load manager dashboard...");
        const response = await fetch('/api/manager/dashboard/', { credentials: 'include' });

        if (!response.ok) {
            console.error("Failed to fetch manager data. Status:", response.status);
            alert('Failed to load manager data. Check console for details.');
            return;
        }

        const data = await response.json();
        console.log("Manager data received:", data);

        // Headcount Widget
        document.querySelector('.headcount-number').textContent = data.headcount.current;
        document.querySelector('.headcount-total').textContent = `out of ${data.headcount.total}`;
        const progressPercent = data.headcount.total > 0 ? (data.headcount.current / data.headcount.total) * 100 : 0;
        document.querySelector('.widget-large .progress').style.width = `${progressPercent}%`;

        // Metrics
        document.querySelector('.metric-value').textContent = data.projectedSavings;
        document.querySelectorAll('.metric-value')[1].textContent = data.wasteReduction;

        // Inventory Alerts
        const inventoryWidget = document.querySelector('.inventory-status');
        inventoryWidget.innerHTML = '';
        data.inventoryAlerts.forEach(alertText => {
            const alertItem = document.createElement('div');
            alertItem.className = 'alert-item warning';
            alertItem.innerHTML = `<span>${alertText}</span>`;
            inventoryWidget.appendChild(alertItem);
        });

        // Headcount Chart
        console.log("Attempting to create or update chart.");
        const ctx = document.getElementById('headcountChart').getContext('2d');

        // Destroy the old chart before creating a new one to prevent errors
        if (headcountChart) {
            headcountChart.destroy();
        }

        headcountChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: data.headcountChart.labels,
                datasets: [
                    {
                        label: 'Actual Headcount',
                        data: data.headcountChart.actual,
                        borderColor: 'rgb(75, 192, 192)',
                        tension: 0.1,
                    },
                    {
                        label: 'AI Forecast',
                        data: data.headcountChart.aiForecast,
                        borderColor: 'rgb(255, 99, 132)',
                        borderDash: [5, 5],
                        tension: 0.1,
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
            }
        });
        console.log("Chart created successfully.");

    } catch (error) {
        console.error("An error occurred in loadManagerDashboard:", error);
        alert("A critical error occurred while loading the dashboard. Please check the console.");
    }
}

window.showView = async function (viewId) {
    document.querySelectorAll('.dashboard-main .view').forEach(v => v.classList.remove('active'));

    // --- START OF CHANGES ---
    if (viewId === 'studentProfile') {
        // If we are showing the profile, fetch the profile data
        try {
            const response = await fetch('/api/student/profile/', { credentials: 'include' });
            if (response.ok) {
                const data = await response.json();
                document.getElementById('profileName').textContent = data.name;
                document.getElementById('profileEmail').textContent = data.email;
                document.getElementById('profileId').textContent = data.student_id;
            }
        } catch (error) {
            console.error("Could not load profile data:", error);
        }
    } else {
        // For all other views, just refresh the points
        try {
            const response = await fetch('/api/student/dashboard/', { credentials: 'include' });
            if (response.ok) {
                const data = await response.json();
                updatePointsDisplay(data.rewards.points);
            }
        } catch (error) {
            console.error("Could not refresh student data:", error);
        }
    }
    // Hide all views
    document.querySelectorAll('.dashboard-main .view').forEach(view => {
        view.classList.remove('active');
    });

    // --- START OF NEW CODE ---
    // Before showing the new view, fetch the latest student data
    // This ensures the points are always up-to-date
    try {
        const response = await fetch('/api/student/dashboard/', { credentials: 'include' });
        if (response.ok) {
            const data = await response.json();
            updatePointsDisplay(data.rewards.points);
        }
    } catch (error) {
        console.error("Could not refresh student data:", error);
    }
    // --- END OF NEW CODE ---

    // Show the requested view
    document.getElementById(viewId).classList.add('active');

    // Also update the active state on the bottom navigation buttons
    document.querySelectorAll('.bottom-nav .nav-item').forEach(navItem => {
        navItem.classList.remove('active');
    });
    document.querySelector(`.bottom-nav .nav-item[onclick="showView('${viewId}')"]`).classList.add('active');

    // --- END OF CHANGES ---

    document.getElementById(viewId).classList.add('active');
    document.querySelectorAll('.bottom-nav .nav-item').forEach(nav => nav.classList.remove('active'));
    document.querySelector(`.bottom-nav .nav-item[onclick="showView('${viewId}')"]`).classList.add('active');
};

// Replace your old showManagerView function with this one

window.showManagerView = function (viewId) {
    document.querySelectorAll('.manager-main .view').forEach(v => v.classList.remove('active'));

    let viewElementId; // <-- Declare variable here

    if (viewId === 'dashboard') {
        loadManagerDashboard();
        viewElementId = 'managerDashboardView'; // <-- SPECIAL CASE FOR DASHBOARD ID
    } else {
        // This handles all other views correctly
        if (viewId === 'prepSheet') loadPrepSheet();
        else if (viewId === 'inventory') loadInventory();
        else if (viewId === 'menuDesigner') loadMenuDesigner();
        else if (viewId === 'feedbackAnalysis') loadFeedbackAnalysis();
        else if (viewId === 'reports') loadReports();

        viewElementId = viewId + 'View'; // Standard naming for other views
    }

    document.getElementById(viewElementId).classList.add('active');

    document.querySelectorAll('.sidebar-nav .nav-item').forEach(nav => nav.classList.remove('active'));
    document.querySelector(`.sidebar-nav .nav-item[onclick="showManagerView('${viewId}')"]`).classList.add('active');
}
// Make functions globally accessible if they are called from HTML onclick attributes
window.login = login;
window.logout = logout;
window.togglePassword = togglePassword;
window.toggleMealStatus = toggleMealStatus;
// Add this new function to static/app.js

async function redeemReward(rewardName, pointsCost) {
    const userConfirmed = confirm(`Are you sure you want to redeem "${rewardName}" for ${pointsCost} points?`);

    if (!userConfirmed) {
        return;
    }

    const response = await fetch('/api/student/redeem-reward/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            rewardName: rewardName,
            pointsCost: pointsCost
        }),
        credentials: 'include'
    });

    const data = await response.json();

    if (data.success) {
        alert(data.message);
        // Update the points display everywhere on the page
        document.getElementById('totalPoints').textContent = data.newPoints;
        document.querySelector('.points-count').textContent = data.newPoints;
    } else {
        alert('Redemption failed: ' + data.message);
    }
}

// Make the new function globally accessible from the HTML
window.redeemReward = redeemReward;

// Add these new functions to static/app.js

// This will be called when the user clicks "View Monthly Plan"
async function showMonthlyPlan() {
    // Navigate to the monthly plan view
    showView('monthlyPlan');

    // Fetch the menu data for the current month (Sept 2025)
    const response = await fetch('/api/student/monthly-menu/?year=2025&month=9', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load menu plan.');
        return;
    }
    const data = await response.json();

    generateCalendar(data);
}

// This function builds the calendar HTML
function generateCalendar(data) {
    const calendarGrid = document.querySelector('.monthly-calendar .calendar-grid');
    calendarGrid.innerHTML = ''; // Clear previous calendar

    const { monthCalendar, menuData } = data;

    // Add day headers
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    daysOfWeek.forEach(day => {
        const dayHeader = document.createElement('div');
        dayHeader.className = 'calendar-header-cell';
        dayHeader.textContent = day;
        calendarGrid.appendChild(dayHeader);
    });

    // Add day cells for the month
    monthCalendar.forEach(week => {
        week.forEach(day => {
            const cell = document.createElement('div');
            cell.className = 'calendar-day-cell';

            if (day !== 0) {
                cell.innerHTML = `<span class="day-number">${day}</span>`;

                // Check if there is a menu for this day
                if (menuData[day]) {
                    const menu = menuData[day];
                    const menuDetails = `
                        <div class="menu-tooltip">
                            <strong>Breakfast:</strong> ${menu.breakfast}<br>
                            <strong>Lunch:</strong> ${menu.lunch}<br>
                            <strong>Dinner:</strong> ${menu.dinner}
                        </div>
                    `;
                    cell.innerHTML += menuDetails;
                    cell.classList.add('has-menu');
                }
            }
            calendarGrid.appendChild(cell);
        });
    });
}

// Make the function globally accessible from the HTML
window.showMonthlyPlan = showMonthlyPlan;

async function loadPrepSheet() {
    const response = await fetch('/api/manager/prep-sheet/', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load prep sheet data.');
        return;
    }
    const data = await response.json();

    // Update the view title
    const viewHeader = document.querySelector('#prepSheetView .view-header h2');
    viewHeader.textContent = `AI Production Plan - ${data.date}`;

    // Find the table body and clear it
    const tableBody = document.querySelector('#prepSheetView .prep-table tbody');
    tableBody.innerHTML = '';

    if (data.prep_data.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">${data.message || 'No meals found for today.'}</td></tr>`;
        return;
    }

    // Populate the table with the new data
    data.prep_data.forEach(item => {
        const row = document.createElement('tr');

        const materialsList = `
            <ul class="materials-list">
                ${item.rawMaterials.map(material => `<li>${material}</li>`).join('')}
            </ul>
            <small style="color: #007bff;"><em>${item.reason}</em></small> 
        `; // Add the AI reason here

        row.innerHTML = `
            <td>${item.menuItem} (${item.meal})</td>
            <td>${item.aiQuantity} (for ${item.headcount} students)</td>
            <td>${materialsList}</td>
            <td><input type="checkbox"></td>
        `;
        tableBody.appendChild(row);
    });
}
async function loadInventory() {
    const response = await fetch('/api/manager/inventory/', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load inventory data.');
        return;
    }
    const data = await response.json();
    const tableBody = document.querySelector('#inventoryView .inventory-table tbody');
    tableBody.innerHTML = ''; // Clear existing data

    if (data.inventory_data.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No items in inventory.</td></tr>';
        return;
    }

    data.inventory_data.forEach(item => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${item.name}</td>
            <td>${item.quantity}</td>
            <td>${item.threshold}</td>
            <td>${item.spoilage_date}</td>
            <td><span class="status--${item.status_class}">${item.status}</span></td>
            <td>
                <button class="btn btn--sm" onclick="editInventoryItem(${item.id})">Edit</button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// Dummy function for the edit button for now
// Replace the old editInventoryItem function with this one
async function editInventoryItem(itemId) {
    // 1. Fetch the item's current data from the backend
    const response = await fetch(`/api/manager/inventory/get/${itemId}/`, { credentials: 'include' });
    if (!response.ok) {
        alert('Could not fetch item details.');
        return;
    }
    const data = await response.json();

    // 2. Populate the edit form with the data
    document.getElementById('editItemId').value = data.id;
    document.getElementById('editItemName').value = data.name;
    document.getElementById('editItemQuantity').value = data.quantity;
    document.getElementById('editItemUnit').value = data.unit;
    document.getElementById('editItemThreshold').value = data.threshold;

    // 3. Show the edit modal
    document.getElementById('editInventoryModal').classList.remove('hidden');
}

// Add this new function
async function submitInventoryUpdate() {
    // 1. Get updated data from the form
    const itemId = document.getElementById('editItemId').value;
    const name = document.getElementById('editItemName').value;
    const quantity = document.getElementById('editItemQuantity').value;
    const unit = document.getElementById('editItemUnit').value;
    const threshold = document.getElementById('editItemThreshold').value;

    if (!name || !quantity || !unit || !threshold) {
        alert('Please fill out all fields.');
        return;
    }

    // 2. Send the updated data to the backend
    const response = await fetch(`/api/manager/inventory/update/${itemId}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
            name: name,
            quantity: parseFloat(quantity),
            unit: unit,
            threshold: parseFloat(threshold)
        })
    });

    const data = await response.json();
    alert(data.message);

    if (data.success) {
        // 3. Close the modal and refresh the inventory list
        closeModal();
        loadInventory();
    }
}


// Make sure the new functions are globally available
window.editInventoryItem = editInventoryItem;
window.submitInventoryUpdate = submitInventoryUpdate;

// A helper function to avoid creating the same chart twice
let analyticsChart = null; // To hold the chart instance
let ratingTrendsChart = null;

function createBarChart(canvasId, labels, data, chartTitle) {
    const ctx = document.getElementById(canvasId).getContext('2d');

    // Destroy the previous chart instance if it exists
    if (canvasId === 'analyticsChart' && analyticsChart) {
        analyticsChart.destroy();
    } else if (canvasId === 'ratingTrendsChart' && ratingTrendsChart) {
        ratingTrendsChart.destroy();
    }

    const newChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Average Rating (out of 5)',
                data: data,
                backgroundColor: 'rgba(75, 192, 192, 0.5)',
                borderColor: 'rgba(75, 192, 192, 1)',
                borderWidth: 1
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true,
                    max: 5
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                title: {
                    display: true,
                    text: chartTitle
                }
            },
            responsive: true,
            maintainAspectRatio: false
        }
    });

    // Store the new chart instance
    if (canvasId === 'analyticsChart') {
        analyticsChart = newChart;
    } else if (canvasId === 'ratingTrendsChart') {
        ratingTrendsChart = newChart;
    }
}


async function loadFeedbackAnalysis() {
    const response = await fetch('/api/manager/feedback-analysis/', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load feedback analysis.');
        return;
    }
    const data = await response.json();
    menuDesignerData = data;

    // Create charts for both Menu Designer and Feedback Analysis pages
    createBarChart('analyticsChart', data.top_dishes.labels, data.top_dishes.data, 'Top 5 Rated Dishes');
    createBarChart('ratingTrendsChart', data.worst_dishes.labels, data.worst_dishes.data, 'Lowest 5 Rated Dishes');

    // Populate the recent feedback comments list
    const feedbackList = document.querySelector('#feedbackAnalysisView .feedback-items');
    feedbackList.innerHTML = ''; // Clear old comments

    if (data.recent_comments.length === 0) {
        feedbackList.innerHTML = '<p>No student feedback submitted yet.</p>';
        return;
    }

    data.recent_comments.forEach(fb => {
        const item = document.createElement('div');
        item.className = 'feedback-item';
        item.innerHTML = `
            <div class="rating">${'⭐'.repeat(fb.rating)}</div>
            <p>"${fb.comment}" - <em>on ${fb.item}</em></p>
            <small>${fb.timestamp}</small>
        `;
        feedbackList.appendChild(item);
    });
}
async function loadReports() {
    const response = await fetch('/api/manager/reports/', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load report data.');
        return;
    }
    const data = await response.json();

    // Populate the Monthly Savings Report card
    const savingsCard = document.querySelector('.reports-grid .card:first-child');
    savingsCard.querySelector('.current-month .value').textContent = data.savings.current_month;
    savingsCard.querySelector('.previous-month .value').textContent = data.savings.previous_month;
    savingsCard.querySelector('.improvement .value').textContent = data.savings.improvement;

    // You can add similar logic here if you expand the waste report card in your HTML
    // For now, the savings report is the primary focus.
}

// --- Feedback Functions ---

async function submitFeedback(buttonElement) {
    const feedbackCard = buttonElement.closest('.feedback-item');

    const mealId = feedbackCard.getAttribute('data-meal-id');
    if (!mealId) {
        alert('Could not identify the meal. Please try again.');
        return;
    }

    const selectedStar = feedbackCard.querySelector('.star-rating .fas.fa-star.selected');
    if (!selectedStar) {
        alert('Please select a star rating!');
        return;
    }
    const rating = selectedStar.getAttribute('data-rating');

    const selectedTags = Array.from(feedbackCard.querySelectorAll('.feedback-tags .tag.active')).map(tag => tag.textContent);

    const comment = feedbackCard.querySelector('textarea').value;

    const response = await fetch('/api/student/submit-feedback/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            meal_id: parseInt(mealId),
            rating: parseInt(rating),
            tags: selectedTags,
            comment: comment
        }),
        credentials: 'include'
    });

    const data = await response.json();

    if (data.success) {
        alert('Thank you for your feedback!');
        buttonElement.textContent = 'Submitted!';
        buttonElement.disabled = true;
        updatePointsDisplay(data.newPoints);
    } else {
        alert('Failed to submit feedback: ' + data.message);
    }
}

// Helper for the star rating UI
function setupStarRating() {
    const ratings = document.querySelectorAll('.star-rating');
    ratings.forEach(rating => {
        const stars = rating.querySelectorAll('.fas.fa-star');
        stars.forEach(star => {
            star.addEventListener('click', () => {
                const ratingValue = star.getAttribute('data-rating');
                stars.forEach(s => s.classList.remove('selected'));
                for (let i = 0; i < ratingValue; i++) {
                    stars[i].classList.add('selected');
                }
            });
        });
    });
}

// Helper for selecting tags
window.toggleTag = function (tagElement) {
    tagElement.classList.toggle('active');
};

// Make the submit function globally available for the HTML onclick
window.submitFeedback = submitFeedback;
// Add this new helper function
function updatePointsDisplay(newPoints) {
    // Update points on the Rewards tab
    const totalPointsElement = document.getElementById('totalPoints');
    if (totalPointsElement) {
        totalPointsElement.textContent = newPoints;
    }

    // Update points on the Home tab's "Impact & Rewards" card
    const pointsCountElement = document.querySelector('.points-count');
    if (pointsCountElement) {
        pointsCountElement.textContent = newPoints;
    }
}
// Add these functions to the end of static/app.js

// This function shows the student profile view
function showStudentProfile() {
    // This reuses the same function as the bottom navigation bar
    showView('studentProfile');
}

// This function opens the notifications modal
function showNotifications() {
    const modal = document.getElementById('notificationModal');
    modal.classList.remove('hidden');
}

// This function closes any open modal
function closeModal() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.add('hidden');
    });
}

// Make the functions globally available for the HTML onclick attributes
window.showStudentProfile = showStudentProfile;
window.showNotifications = showNotifications;
window.closeModal = closeModal;
// Add this function to the end of static/app.js

async function downloadMealPlan() {
    alert('Generating meal plan for download...');

    // 1. Fetch the menu data for the month
    const response = await fetch('/api/student/monthly-menu/?year=2025&month=9', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not fetch menu data to generate file.');
        return;
    }
    const data = await response.json();

    // 2. Format the data into a CSV (Comma-Separated Values) string
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Date,Breakfast,Lunch,Dinner\r\n"; // Add headers

    for (const day in data.menuData) {
        const menu = data.menuData[day];
        const date = `2025-09-${day}`;
        const row = [date, menu.breakfast, menu.lunch, menu.dinner].join(",");
        csvContent += row + "\r\n";
    }

    // 3. Create a virtual link and trigger the download
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "september_2025_meal_plan.csv");
    document.body.appendChild(link); // Required for Firefox

    link.click(); // This will download the data file
    link.remove(); // Clean up the link element
}


// Make the function globally available for the HTML onclick attribute
window.downloadMealPlan = downloadMealPlan;

// Add these functions to the end of static/app.js

function printPrepSheet() {
    // Temporarily hide elements you don't want to print
    const header = document.querySelector('.manager-header');
    const sidebar = document.querySelector('.sidebar');
    const viewActions = document.querySelector('#prepSheetView .view-actions');

    header.style.display = 'none';
    sidebar.style.display = 'none';
    viewActions.style.display = 'none';

    // Trigger the browser's print dialog
    window.print();

    // Show the elements again after printing
    header.style.display = '';
    sidebar.style.display = '';
    viewActions.style.display = '';
}

function exportCSV() {
    const table = document.querySelector(".prep-table");
    let csvContent = "data:text/csv;charset=utf-8,";

    // Get headers
    const headers = Array.from(table.querySelectorAll("thead th"))
        .map(th => `"${th.textContent}"`).join(",");
    csvContent += headers + "\r\n";

    // Get rows
    const rows = table.querySelectorAll("tbody tr");
    rows.forEach(row => {
        const cols = row.querySelectorAll("td");
        const rowData = [
            `"${cols[0].textContent}"`, // Menu Item
            `"${cols[1].textContent.replace(/\s+/g, ' ').trim()}"`, // AI Quantity
            `"${Array.from(cols[2].querySelectorAll('li')).map(li => li.textContent).join('; ')}"` // Raw Materials
        ].join(",");
        csvContent += rowData + "\r\n";
    });

    // Create virtual link and trigger download
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "prep_sheet.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
}


// Make the functions globally available for the HTML onclick attributes
window.printPrepSheet = printPrepSheet;
window.exportCSV = exportCSV;
// Add these functions to the end of static/app.js

function addInventoryItem() {
    // Show the modal
    document.getElementById('addInventoryModal').classList.remove('hidden');
}

async function submitNewInventoryItem() {
    // 1. Get data from the form
    const name = document.getElementById('itemName').value;
    const quantity = document.getElementById('itemQuantity').value;
    const unit = document.getElementById('itemUnit').value;
    const threshold = document.getElementById('itemThreshold').value;

    if (!name || !quantity || !unit || !threshold) {
        alert('Please fill out all fields.');
        return;
    }

    // 2. Send data to the backend
    const response = await fetch('/api/manager/inventory/add/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
            name: name,
            quantity: parseFloat(quantity),
            unit: unit,
            threshold: parseFloat(threshold)
        })
    });

    const data = await response.json();
    alert(data.message);

    if (data.success) {
        // 3. Close modal and refresh the inventory list
        closeModal();
        document.getElementById('addInventoryForm').reset(); // Clear the form
        loadInventory(); // Reload the inventory table with the new item
    }
}

// Make the functions globally available
window.addInventoryItem = addInventoryItem;
window.submitNewInventoryItem = submitNewInventoryItem;

// Add this function to the end of static/app.js

function approveMenu() {
    // For now, we will just show a confirmation alert.
    // A full implementation would send a request to the backend.
    const confirmed = confirm("Are you sure you want to approve this weekly menu?");

    if (confirmed) {
        alert("Weekly menu has been approved and published!");
        // Here you could disable the button or change its text
    }
}

// Make the function globally available for the HTML onclick attribute
window.approveMenu = approveMenu;

// Add this new function to the end of static/app.js

function showAnalyticsTab(tabName) {
    // 1. Update the active state on the buttons
    document.querySelectorAll('#menuDesignerView .analytics-tabs .tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    document.querySelector(`#menuDesignerView .analytics-tabs .tab-btn[onclick="showAnalyticsTab('${tabName}')"]`).classList.add('active');

    // 2. Draw the correct chart based on the selected tab
    switch (tabName) {
        case 'feedback':
            // Use the real data we already fetched
            if (menuDesignerData.top_dishes) {
                createBarChart('analyticsChart', menuDesignerData.top_dishes.labels, menuDesignerData.top_dishes.data, 'Top 5 Rated Dishes');
            }
            break;
        case 'waste':
            // Use simulated data for the waste chart
            const wasteLabels = ['Dal Makhani', 'Rice', 'Rajma Chawal', 'Poha'];
            const wasteData = [25, 18, 15, 8]; // Example: Percentage of waste
            createBarChart('analyticsChart', wasteLabels, wasteData, 'Dishes with Most Waste (%)');
            break;
        case 'consumption':
            // Use simulated data for the consumption chart
            const consumptionLabels = ['Paneer Butter Masala', 'Chole Bhature', 'Aloo Paratha'];
            const consumptionData = [98, 95, 92]; // Example: Percentage consumed
            createBarChart('analyticsChart', consumptionLabels, consumptionData, 'Most Consumed Dishes (%)');
            break;
    }
}

// Make the function globally available
window.showAnalyticsTab = showAnalyticsTab;
async function loadMenuDesigner() {
    // This function can also be used to load feedback analysis charts
    loadFeedbackAnalysis();

    const response = await fetch('/api/manager/menu-designer/', { credentials: 'include' });
    if (!response.ok) {
        alert('Could not load AI menu suggestions.');
        return;
    }
    const data = await response.json();
    const suggestions = data.ai_suggestions;

    const calendarDay = document.querySelector('#menuDesignerView .calendar-day');

    // Update Breakfast
    const breakfastSlot = calendarDay.querySelector('.meal-slot:nth-child(2)');
    breakfastSlot.querySelector('span').textContent = `Breakfast: ${suggestions.breakfast.name}`;
    breakfastSlot.querySelector('i').setAttribute('title', suggestions.breakfast.reason);

    // Update Lunch
    const lunchSlot = calendarDay.querySelector('.meal-slot:nth-child(3)');
    lunchSlot.querySelector('span').textContent = `Lunch: ${suggestions.lunch.name}`;
    lunchSlot.querySelector('i').setAttribute('title', suggestions.lunch.reason);

    // Update Dinner
    const dinnerSlot = calendarDay.querySelector('.meal-slot:nth-child(4)');
    dinnerSlot.querySelector('span').textContent = `Dinner: ${suggestions.dinner.name}`;
    dinnerSlot.querySelector('i').setAttribute('title', suggestions.dinner.reason);
}
// Add this to the end of static/app.js

function showManagerProfile() {
    // For now, this will just log out the manager.
    // This can be expanded later to show a profile modal.
    const confirmed = confirm("This will log you out. Are you sure?");
    if (confirmed) {
        logout();
    }
}

// Make the function globally available
window.showManagerProfile = showManagerProfile;