const API_URL = 'http://localhost:8000';

// Navigation Logic
document.querySelectorAll('.nav-links li').forEach(item => {
    item.addEventListener('click', () => {
        // Update active nav
        document.querySelector('.nav-links li.active').classList.remove('active');
        item.classList.add('active');

        // Show section
        const target = item.getAttribute('data-target');
        document.querySelector('.content-section.active').classList.remove('active');
        document.getElementById(target).classList.add('active');

        // Render dashboard chart if switching to it
        if (target === 'dashboard-section') {
            fetchDashboardData();
        }
    });
});

// -------------------------------------------------------------------------
// 1. INVOICE UPLOAD & SCANNING
// -------------------------------------------------------------------------
const uploadArea = document.getElementById('upload-dropzone');
const fileInput = document.getElementById('invoice-upload');

// Camera Elements
const cameraModal = document.getElementById('camera-modal');
const webcamVideo = document.getElementById('webcam-video');
const webcamCanvas = document.getElementById('webcam-canvas');
let stream = null;

// Drag and drop events
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, preventDefaults, false);
});
function preventDefaults(e) { e.preventDefault(); e.stopPropagation(); }

['dragenter', 'dragover'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => uploadArea.closest('.upload-container').style.borderColor = 'var(--success)');
});
['dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => uploadArea.closest('.upload-container').style.borderColor = '');
});

uploadArea.addEventListener('drop', (e) => {
    let dt = e.dataTransfer;
    let files = dt.files;
    if (files.length) handleUpload(files[0]);
});

// Open file dialog on button/label click and reset value to allow SAME file re-selection
fileInput.addEventListener('click', () => {
    fileInput.value = null;
});

fileInput.addEventListener('change', (e) => {
    console.log("File selected:", e.target.files[0]?.name);
    if (e.target.files.length) handleUpload(e.target.files[0]);
});

async function handleUpload(file) {
    console.log("Starting upload for:", file.name);
    const formData = new FormData();
    formData.append("file", file);

    // Show processing UI
    document.querySelector('.upload-container').classList.add('hidden');
    document.getElementById('results-view').classList.add('hidden');
    document.getElementById('processing-overlay').classList.remove('hidden');

    try {
        const response = await fetch(`${API_URL}/upload-invoice`, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error("Processing failed");
        
        const data = await response.json();
        displayResults(data);
    } catch (error) {
        console.error("Upload Error Details:", error);
        alert(`Error processing invoice: ${error.message}. Ensure backend is running on ${API_URL}`);
        document.querySelector('.upload-container').classList.remove('hidden');
    } finally {
        document.getElementById('processing-overlay').classList.add('hidden');
    }
}

// -------------------------------------------------------------------------
// 1B. CAMERA SCANNING LOGIC
// -------------------------------------------------------------------------
document.getElementById('open-camera-btn').addEventListener('click', async (e) => {
    e.preventDefault();
    e.stopPropagation(); // prevent triggering the dropzone click
    
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Camera API is not supported by your browser or requires a secure HTTPS connection.");
        return;
    }

    cameraModal.classList.add('active');
    
    try {
        // Simple generic video request - most compatible across all devices
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        webcamVideo.srcObject = stream;
        webcamVideo.play().catch(e => console.error("Play error:", e));
    } catch (err) {
        alert("Camera access failed! " + err.name + ": " + err.message + "\n\nPlease make sure your browser has permission to access the camera, and no other app is using it.");
        console.error("Camera Error:", err);
        cameraModal.classList.remove('active');
    }
});

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
}

document.getElementById('close-camera-btn').addEventListener('click', () => {
    cameraModal.classList.remove('active');
    stopCamera();
});

document.getElementById('capture-btn').addEventListener('click', () => {
    if (!stream) return;
    
    // Set canvas dimensions to match the raw high-res video stream
    webcamCanvas.width = webcamVideo.videoWidth;
    webcamCanvas.height = webcamVideo.videoHeight;
    const ctx = webcamCanvas.getContext('2d');
    
    // Draw current frame to canvas
    ctx.drawImage(webcamVideo, 0, 0, webcamCanvas.width, webcamCanvas.height);
    
    // Convert to Image File
    webcamCanvas.toBlob((blob) => {
        stopCamera();
        cameraModal.classList.remove('active');
        
        // Pass the photo blob directly to our OpenCV + Llama3 Upload handler
        const file = new File([blob], "camera_scan.jpg", { type: "image/jpeg" });
        handleUpload(file);
    }, 'image/jpeg', 0.95);
});

function displayResults(data) {
    const { structured_data, fraud_report, alerts, notification } = data;
    
    // Show Notification Toast if Email was "sent"
    if (notification) {
        const toast = document.getElementById('notification-toast');
        document.getElementById('toast-msg').innerText = `Email alert sent to ${notification.to}`;
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 5000);
    }
    const inv = structured_data.invoice || {};
    const sup = structured_data.supplier || {};
    const tot = structured_data.totals || {};

    // 1. Update Fraud Banner
    const banner = document.getElementById('fraud-banner');
    const scoreVal = document.getElementById('fraud-score-value');
    const alertBox = document.getElementById('fraud-alerts-container');
    
    let score = fraud_report.fraud_risk_score;
    scoreVal.innerText = `${score}%`;
    banner.className = 'fraud-banner glass-panel'; // reset
    if (score >= 70) banner.classList.add('danger');
    else if (score >= 30) banner.classList.add('warning');

    // Build alerts list
    alertBox.innerHTML = '';
    if (fraud_report.alerts.length > 0) {
        const ul = document.createElement('ul');
        fraud_report.alerts.forEach(msg => {
            ul.innerHTML += `<li><i class="ri-error-warning-line"></i> ${msg}</li>`;
        });
        alertBox.appendChild(ul);
    } else {
        alertBox.innerHTML = `<ul><li><i class="ri-shield-check-line" style="color:var(--success)"></i> No critical discrepancies detected.</li></ul>`;
    }

    // 2. Populate Data Cards
    document.getElementById('res-supplier-name').innerText = sup.name || 'N/A';
    document.getElementById('res-supplier-gstin').innerText = sup.gstin || 'N/A';
    document.getElementById('res-supplier-phone').innerText = sup.phone || 'N/A';

    document.getElementById('res-invoice-number').innerText = inv.invoice_number || 'N/A';
    document.getElementById('res-invoice-date').innerText = inv.invoice_date || 'N/A';
    document.getElementById('res-invoice-total').innerText = tot.grand_total || 'N/A';

    // 3. Populate OCR Text
    document.getElementById('res-ocr-text').innerText = data.ocr_text || 'No raw text extracted.';

    // 4. Populate Items Table
    const tbody = document.getElementById('res-items-table');
    tbody.innerHTML = '';
    const items = structured_data.items || [];
    if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center">No line items detected</td></tr>';
    } else {
        items.forEach(item => {
            tbody.innerHTML += `
                <tr>
                    <td>${item.name || '-'}</td>
                    <td>${item.hsn || '-'}</td>
                    <td>${item.qty || '-'} ${item.uom || ''}</td>
                    <td>${item.rate || '-'}</td>
                    <td>${item.amount || '-'}</td>
                </tr>
            `;
        });
    }

    // 4. Update JSON view block
    document.getElementById('json-code-block').innerText = JSON.stringify(structured_data, null, 2);

    // Show results
    document.getElementById('results-view').classList.remove('hidden');
    // Also re-show upload for another invoice
    const uc = document.querySelector('.upload-container');
    uc.classList.remove('hidden');
    uc.style.marginTop = '2rem'; // make space
}

// -------------------------------------------------------------------------
// 2. DASHBOARD ANALYTICS
// -------------------------------------------------------------------------
let lineChart = null;

document.getElementById('refresh-dashboard').addEventListener('click', fetchDashboardData);

async function fetchDashboardData() {
    try {
        const res = await fetch(`${API_URL}/dashboard`);
        if (!res.ok) throw new Error("Failed to fetch dashboard");
        const stats = await res.json();

        document.getElementById('dash-total-invoices').innerText = stats.total_invoices || 0;
        document.getElementById('dash-total-spends').innerText = `₹${stats.total_spending || 0}`;
        document.getElementById('dash-top-supplier').innerText = stats.top_supplier || 'N/A';
        document.getElementById('dash-predicted').innerText = `₹${stats.predicted_next_month || 0}`;

        // Populate Alert History Table
        const alertBody = document.getElementById('dash-alerts-table');
        if (stats.alert_history && stats.alert_history.length > 0) {
            alertBody.innerHTML = '';
            stats.alert_history.reverse().forEach(alert => {
                alertBody.innerHTML += `
                    <tr>
                        <td style="color:var(--text-muted)">${alert.timestamp}</td>
                        <td><strong>${alert.vendor}</strong></td>
                        <td><span class="badge ${alert.type.includes('MISTAKE') ? 'danger' : 'warning'}">${alert.type}</span></td>
                        <td style="font-size:0.85rem">${alert.details}</td>
                    </tr>
                `;
            });
        }

        renderChart(stats.monthly_spending || []);

    } catch (e) {
        console.error("Dashboard error:", e);
    }
}

function renderChart(monthlyData) {
    const ctx = document.getElementById('spendingChart').getContext('2d');
    
    if (lineChart) lineChart.destroy();

    const labels = monthlyData.map(d => d.month);
    const data = monthlyData.map(d => d.total);

    // Default mock data if empty
    const cLabels = labels.length ? labels : ['Jan', 'Feb', 'Mar', 'Apr', 'May'];
    const cData = data.length ? data : [0, 0, 0, 0, 0];

    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.4)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0.0)');

    lineChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: cLabels,
            datasets: [{
                label: 'Monthly Spending (₹)',
                data: cData,
                borderColor: '#6366f1',
                backgroundColor: gradient,
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#0f172a',
                pointBorderColor: '#6366f1',
                pointBorderWidth: 2,
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { display: false, color: 'rgba(255,255,255,0.05)' } },
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
            }
        }
    });
}

// -------------------------------------------------------------------------
// 3. AI CHAT ASSISTANT
// -------------------------------------------------------------------------
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-chat-btn');
const messagesBox = document.getElementById('chat-messages');

chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleChat();
});

sendBtn.addEventListener('click', handleChat);

async function handleChat() {
    const q = chatInput.value.trim();
    if (!q) return;

    // Append user message
    messagesBox.innerHTML += `
        <div class="message user-message fade-in">
            <div class="avatar"><i class="ri-user-smile-line"></i></div>
            <div class="bubble">${q}</div>
        </div>
    `;
    chatInput.value = '';
    scrollToBottom();

    // Show loading indicator
    const tempId = 'msg-' + Date.now();
    messagesBox.innerHTML += `
        <div class="message ai-message fade-in" id="${tempId}">
            <div class="avatar"><i class="ri-robot-2-fill"></i></div>
            <div class="bubble" style="color:var(--text-muted)">Thinking...</div>
        </div>
    `;
    scrollToBottom();

    try {
        const formData = new FormData();
        formData.append("question", q);

        const res = await fetch(`${API_URL}/chat`, { method: 'POST', body: formData });
        const data = await res.json();

        document.getElementById(tempId).innerHTML = `
            <div class="avatar"><i class="ri-robot-2-fill"></i></div>
            <div class="bubble">${data.answer || "Sorry, I couldn't generate an answer."}</div>
        `;
    } catch(e) {
        document.getElementById(tempId).innerHTML = `
            <div class="avatar" style="color:var(--danger)"><i class="ri-error-warning-fill"></i></div>
            <div class="bubble" style="color:var(--danger)">Error connecting to AI. Is the server running?</div>
        `;
    }
    scrollToBottom();
}

function scrollToBottom() {
    messagesBox.scrollTop = messagesBox.scrollHeight;
}
