/**
 * PD Motors - Sistema de Gestión de Taller Mecánico
 * Versión Web - Single Page Application
 * Santiago, Chile
 */

// ==================== CONFIGURACIÓN INICIAL ====================

const TASK_CATEGORIES = {
    'TREN DELANTERO': [
        'Revisión amortiguadores', 'Cambio rótulas', 'Cambio terminales',
        'Alineación', 'Balanceo', 'Cambio rodamientos', 'Revisión dirección', 'Cambio bujes'
    ],
    'MOTOR': [
        'Cambio aceite motor', 'Cambio filtro aceite', 'Cambio filtro aire',
        'Cambio bujías', 'Revisión correa distribución', 'Cambio correa alternador',
        'Limpieza inyectores', 'Cambio bomba agua', 'Revisión radiador', 'Cambio termostato'
    ],
    'CAMBIOS/TRANSMISIÓN': [
        'Cambio aceite caja', 'Revisión embrague', 'Cambio kit embrague',
        'Revisión diferencial', 'Cambio crucetas', 'Revisión cardán'
    ],
    'ELÉCTRICO': [
        'Revisión batería', 'Cambio batería', 'Revisión alternador',
        'Revisión motor arranque', 'Revisión luces', 'Cambio focos',
        'Revisión fusibles', 'Diagnóstico computadora'
    ],
    'FRENOS': [
        'Cambio pastillas delanteras', 'Cambio pastillas traseras',
        'Cambio discos delanteros', 'Cambio discos traseros',
        'Purga de frenos', 'Cambio líquido frenos', 'Revisión freno mano'
    ],
    'OTROS': [
        'Lavado motor', 'Escaneo general', 'Revisión general',
        'Cambio limpiaparabrisas', 'Revisión aire acondicionado', 'Carga aire acondicionado'
    ]
};

// Variables globales
let currentUser = null;
let editingVehicleId = null;
let editingWorkerId = null;
let editingInventoryId = null;
let editingSupplierId = null;
let currentVehiclesTab = 'activos';
let useInventoryItemId = null;

// ==================== INICIALIZACIÓN ====================

document.addEventListener('DOMContentLoaded', () => {
    initializeData();
    setupEventListeners();
    checkExistingSession();
    updateCurrentDate();
});

function initializeData() {
    if (!localStorage.getItem('pdm_users')) {
        const defaultUsers = [
            { id: 1, name: 'Administrador', username: 'admin', password: 'admin', role: 'admin' },
            { id: 2, name: 'Trabajador Demo', username: 'trabajador', password: '1234', role: 'trabajador' }
        ];
        localStorage.setItem('pdm_users', JSON.stringify(defaultUsers));
    }
    if (!localStorage.getItem('pdm_vehicles')) localStorage.setItem('pdm_vehicles', JSON.stringify([]));
    if (!localStorage.getItem('pdm_inventory')) localStorage.setItem('pdm_inventory', JSON.stringify([]));
    if (!localStorage.getItem('pdm_suppliers')) localStorage.setItem('pdm_suppliers', JSON.stringify([]));
    if (!localStorage.getItem('pdm_shifts')) localStorage.setItem('pdm_shifts', JSON.stringify([]));
    if (!localStorage.getItem('pdm_logs')) localStorage.setItem('pdm_logs', JSON.stringify([]));
}

function setupEventListeners() {
    document.getElementById('loginBtn').addEventListener('click', handleLogin);
    document.getElementById('loginPass').addEventListener('keypress', e => { if (e.key === 'Enter') handleLogin(); });
    document.getElementById('loginUser').addEventListener('keypress', e => { if (e.key === 'Enter') document.getElementById('loginPass').focus(); });

    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            if (page) showPage(page);
        });
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });

    document.getElementById('userAvatar').addEventListener('click', e => {
        e.stopPropagation();
        document.getElementById('userDropdown').classList.toggle('active');
    });

    document.addEventListener('click', () => {
        document.getElementById('userDropdown').classList.remove('active');
    });

    document.getElementById('vehicleForm').addEventListener('submit', handleVehicleSubmit);
    document.getElementById('vPlaca').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });
    document.getElementById('vCliente').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });
    document.getElementById('vRut').addEventListener('input', formatRutInput);
    document.getElementById('searchInput').addEventListener('keypress', e => { if (e.key === 'Enter') searchVehicles(); });

    document.querySelectorAll('.calendar-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.calendar-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderCalendar(tab.dataset.filter);
        });
    });

    document.querySelector('.content').addEventListener('click', () => {
        document.getElementById('sidebar').classList.remove('open');
    });

    window.addEventListener('beforeunload', saveSessionTime);
    renderTasksForm();
}

function checkExistingSession() {
    const savedUser = localStorage.getItem('pdm_currentUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        showApp();
    }
}

// ==================== AUTENTICACIÓN ====================

function handleLogin() {
    const username = document.getElementById('loginUser').value.trim().toLowerCase();
    const password = document.getElementById('loginPass').value;

    const users = JSON.parse(localStorage.getItem('pdm_users'));
    const user = users.find(u => u.username.toLowerCase() === username && u.password === password);

    if (user) {
        currentUser = user;
        localStorage.setItem('pdm_currentUser', JSON.stringify(user));
        localStorage.setItem('pdm_sessionStart', Date.now().toString());
        showApp();
        showNotification('success', '¡Bienvenido!', `Hola ${user.name}`);
    } else {
        document.getElementById('loginError').classList.add('show');
        document.querySelector('.login-container').classList.add('animate-shake');
        setTimeout(() => {
            document.querySelector('.login-container').classList.remove('animate-shake');
        }, 500);
    }
}

function logout() {
    saveSessionTime();
    currentUser = null;
    localStorage.removeItem('pdm_currentUser');
    localStorage.removeItem('pdm_sessionStart');
    document.getElementById('appScreen').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('loginUser').value = '';
    document.getElementById('loginPass').value = '';
    document.getElementById('loginError').classList.remove('show');
}

function saveSessionTime() {
    if (!currentUser || currentUser.role === 'admin') return;
    
    const sessionStart = localStorage.getItem('pdm_sessionStart');
    if (!sessionStart) return;

    const startTime = parseInt(sessionStart);
    const endTime = Date.now();
    const minutes = Math.round((endTime - startTime) / 60000);

    if (minutes > 0) {
        const logs = JSON.parse(localStorage.getItem('pdm_logs'));
        logs.push({
            id: Date.now(),
            worker: currentUser.name,
            workerId: currentUser.id,
            date: formatDateDisplay(new Date()),
            dateInternal: formatDateInternal(new Date()),
            minutes: minutes,
            startTime: new Date(startTime).toLocaleTimeString('es-CL'),
            endTime: new Date(endTime).toLocaleTimeString('es-CL')
        });
        localStorage.setItem('pdm_logs', JSON.stringify(logs));
    }
}

function showApp() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'block';

    document.getElementById('headerUserName').textContent = currentUser.name;
    document.getElementById('headerUserRole').textContent = currentUser.role === 'admin' ? 'Dueño' : 'Trabajador';
    document.getElementById('userAvatar').textContent = currentUser.name.charAt(0).toUpperCase();

    document.getElementById('profileName').textContent = currentUser.name;
    document.getElementById('profileRole').textContent = currentUser.role === 'admin' ? 'Dueño' : 'Trabajador';
    document.getElementById('profileAvatar').textContent = currentUser.name.charAt(0).toUpperCase();
    document.getElementById('profileUsername').value = currentUser.username;

    // Mostrar/ocultar elementos admin
    const adminElements = document.querySelectorAll('.admin-only');
    adminElements.forEach(el => {
        el.style.display = currentUser.role === 'admin' ? '' : 'none';
    });

    showPage('dashboard');
}

// ==================== NAVEGACIÓN ====================

function showPage(pageName) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const page = document.getElementById(`page-${pageName}`);
    if (page) {
        page.classList.add('active');
        const navItem = document.querySelector(`.nav-item[data-page="${pageName}"]`);
        if (navItem) navItem.classList.add('active');
    }

    document.getElementById('sidebar').classList.remove('open');

    // Renderizar contenido según página
    switch (pageName) {
        case 'dashboard': renderDashboard(); break;
        case 'personal': renderWorkers(); break;
        case 'inventario': renderInventory(); break;
        case 'proveedores': renderSuppliers(); break;
        case 'turnos': renderShifts(); break;
        case 'logs': renderLogs(); break;
    }
}

// ==================== UTILIDADES ====================

function formatDateDisplay(date) {
    if (typeof date === 'string') date = new Date(date + 'T12:00:00');
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
}

function formatDateInternal(date) {
    if (typeof date === 'string' && date.includes('/')) {
        const parts = date.split('/');
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    const d = date.getDate().toString().padStart(2, '0');
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const y = date.getFullYear();
    return `${y}-${m}-${d}`;
}

function updateCurrentDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = now.toLocaleDateString('es-CL', options);
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Validación de placa chilena (XXXX11 o XX1111)
function validatePlate(plate) {
    const pattern1 = /^[A-Z]{4}\d{2}$/;  // XXXX11
    const pattern2 = /^[A-Z]{2}\d{4}$/;  // XX1111
    return pattern1.test(plate) || pattern2.test(plate);
}

// Validación y formato de RUT chileno
function formatRutInput(e) {
    let value = e.target.value.replace(/[^0-9kK]/g, '');
    if (value.length > 1) {
        let dv = value.slice(-1);
        let rut = value.slice(0, -1);
        rut = rut.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        e.target.value = rut + '-' + dv.toUpperCase();
    }
}

function validateRut(rut) {
    if (!rut || rut.length < 3) return false;
    const clean = rut.replace(/[^0-9kK]/g, '');
    if (clean.length < 2) return false;
    
    const body = clean.slice(0, -1);
    const dv = clean.slice(-1).toUpperCase();
    
    let sum = 0;
    let mul = 2;
    for (let i = body.length - 1; i >= 0; i--) {
        sum += parseInt(body[i]) * mul;
        mul = mul === 7 ? 2 : mul + 1;
    }
    const expectedDv = 11 - (sum % 11);
    const dvMap = { 11: '0', 10: 'K' };
    const calculatedDv = dvMap[expectedDv] || expectedDv.toString();
    
    return dv === calculatedDv;
}

function getDaysUntil(dateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + 'T12:00:00');
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

// ==================== NOTIFICACIONES ====================

function showNotification(type, title, message) {
    const container = document.getElementById('notificationsContainer');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    
    notification.innerHTML = `
        <span class="notification-icon">${icons[type] || 'ℹ'}</span>
        <div class="notification-content">
            <div class="notification-title">${title}</div>
            <div class="notification-message">${message}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('removing');
        setTimeout(() => notification.remove(), 300);
    }, 4000);
}

// ==================== MODALES ====================

function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

function showConfirm(title, message, callback) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmBtn').onclick = () => {
        closeModal('confirmModal');
        callback();
    };
    openModal('confirmModal');
}

// ==================== DASHBOARD ====================

function renderDashboard() {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    const today = formatDateInternal(new Date());

    // Stats
    const totalVehicles = vehicles.length;
    const activeVehicles = vehicles.filter(v => !v.completed && calculateProgress(v.tasks) < 100);
    const pendingToday = vehicles.filter(v => v.deliveryDateInternal === today && !v.completed).length;
    const completed = vehicles.filter(v => v.completed || calculateProgress(v.tasks) === 100).length;

    document.querySelector('#statTotal .stat-value').textContent = totalVehicles;
    document.getElementById('statPending').textContent = pendingToday;
    document.getElementById('statCompleted').textContent = completed;

    // Alertas
    renderAlerts(vehicles);

    // Calendario
    renderCalendar('today');

    // Vehículos en proceso
    renderActiveVehicles(activeVehicles);
}

function renderAlerts(vehicles) {
    const alertsList = document.getElementById('alertsList');
    const alerts = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    vehicles.forEach(v => {
        if (v.completed) return;
        const daysUntil = getDaysUntil(v.deliveryDateInternal);
        const progress = calculateProgress(v.tasks);

        if (daysUntil < 0) {
            alerts.push({ type: 'urgent', icon: '🚨', text: `¡ATRASADO! ${v.plate} debía entregarse el ${formatDateDisplay(v.deliveryDateInternal)}`, vehicle: v });
        } else if (daysUntil === 0 && progress < 100) {
            alerts.push({ type: 'urgent', icon: '⚠️', text: `${v.plate} debe entregarse HOY (${progress}% completado)`, vehicle: v });
        } else if (daysUntil === 1 && progress < 80) {
            alerts.push({ type: 'warning', icon: '⏰', text: `${v.plate} entrega MAÑANA con solo ${progress}% avance`, vehicle: v });
        } else if (daysUntil <= 3 && progress < 50) {
            alerts.push({ type: 'info', icon: '📋', text: `${v.plate} entrega en ${daysUntil} días con ${progress}% avance`, vehicle: v });
        }
    });

    document.getElementById('statAlerts').textContent = alerts.filter(a => a.type === 'urgent').length;

    if (alerts.length === 0) {
        alertsList.innerHTML = '<div class="empty-state" style="padding: 30px;"><p>✓ No hay alertas activas</p></div>';
        return;
    }

    alertsList.innerHTML = alerts.map(a => `
        <div class="alert-item ${a.type}" onclick="openVehicleModal('${a.vehicle.id}')" style="cursor: pointer;">
            <span class="alert-icon">${a.icon}</span>
            <span class="alert-text">${a.text}</span>
        </div>
    `).join('');
}

function renderCalendar(filter) {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles')).filter(v => !v.completed);
    const calendarList = document.getElementById('calendarList');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let filtered = vehicles;

    switch (filter) {
        case 'today':
            filtered = vehicles.filter(v => getDaysUntil(v.deliveryDateInternal) === 0);
            break;
        case 'tomorrow':
            filtered = vehicles.filter(v => getDaysUntil(v.deliveryDateInternal) === 1);
            break;
        case 'soon':
            filtered = vehicles.filter(v => {
                const days = getDaysUntil(v.deliveryDateInternal);
                return days >= 0 && days <= 7;
            });
            break;
    }

    filtered.sort((a, b) => new Date(a.deliveryDateInternal) - new Date(b.deliveryDateInternal));

    if (filtered.length === 0) {
        calendarList.innerHTML = '<div class="empty-state" style="padding: 30px;"><p>No hay entregas programadas</p></div>';
        return;
    }

    calendarList.innerHTML = filtered.map(v => {
        const days = getDaysUntil(v.deliveryDateInternal);
        let badgeClass = 'later';
        let badgeText = `${days} días`;

        if (days < 0) { badgeClass = 'today'; badgeText = 'ATRASADO'; }
        else if (days === 0) { badgeClass = 'today'; badgeText = 'HOY'; }
        else if (days === 1) { badgeClass = 'tomorrow'; badgeText = 'MAÑANA'; }
        else if (days <= 3) { badgeClass = 'soon'; badgeText = `${days} días`; }

        return `
            <div class="calendar-item ${badgeClass}" onclick="openVehicleModal('${v.id}')" style="cursor: pointer;">
                <span class="calendar-date">${formatDateDisplay(v.deliveryDateInternal)}</span>
                <div class="calendar-info">
                    <div class="calendar-plate">${v.plate}</div>
                    <div class="calendar-client">${v.client}</div>
                </div>
                <span class="calendar-badge ${badgeClass}">${badgeText}</span>
            </div>
        `;
    }).join('');
}

function renderActiveVehicles(vehicles) {
    const grid = document.getElementById('vehiclesGrid');

    if (vehicles.length === 0) {
        grid.innerHTML = `
            <div class="empty-state glass" style="grid-column: 1/-1;">
                <div class="empty-state-icon">🚗</div>
                <p class="empty-state-text">No hay vehículos en proceso</p>
                <button class="btn btn-primary" onclick="showPage('ingresar')">
                    <span>+</span> Ingresar Vehículo
                </button>
            </div>
        `;
        return;
    }

    // Ordenar por fecha de entrega (más cercana primero)
    vehicles.sort((a, b) => new Date(a.deliveryDateInternal) - new Date(b.deliveryDateInternal));

    grid.innerHTML = vehicles.map(v => {
        const progress = calculateProgress(v.tasks);
        let progressClass = 'low';
        if (progress >= 80) progressClass = 'high';
        else if (progress >= 50) progressClass = 'medium';

        const days = getDaysUntil(v.deliveryDateInternal);
        let statusText = days < 0 ? 'ATRASADO' : days === 0 ? 'HOY' : days === 1 ? 'MAÑANA' : `${days} días`;

        return `
            <div class="vehicle-card glass" onclick="openVehicleModal('${v.id}')">
                <div class="vehicle-header">
                    <span class="vehicle-plate">${v.plate}</span>
                    <span class="vehicle-status active">${statusText}</span>
                </div>
                <div class="vehicle-client">${v.client}</div>
                <div class="vehicle-date">Entrega: ${formatDateDisplay(v.deliveryDateInternal)}</div>
                ${v.brand || v.model ? `<div class="vehicle-date">${v.brand || ''} ${v.model || ''}</div>` : ''}
                <div class="progress-container">
                    <div class="progress-label">
                        <span>Avance</span>
                        <span>${progress}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill ${progressClass}" style="width: ${progress}%"></div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ==================== VEHÍCULOS ====================

function calculateProgress(tasks) {
    if (!tasks || tasks.length === 0) return 0;
    const completed = tasks.filter(t => t.completed).length;
    return Math.round((completed / tasks.length) * 100);
}

function renderTasksForm() {
    const container = document.getElementById('tasksContainer');
    container.innerHTML = Object.entries(TASK_CATEGORIES).map(([category, tasks]) => `
        <div class="tasks-category">
            <div class="tasks-category-header" onclick="toggleTaskCategory(this)">
                <span class="arrow">▶</span>
                <span class="tasks-category-title">${category}</span>
                <span class="tasks-category-count">0/${tasks.length}</span>
            </div>
            <div class="tasks-list">
                ${tasks.map(task => `
                    <div class="task-item" onclick="toggleTask(this)">
                        <div class="task-checkbox"></div>
                        <span class="task-name">${task}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function toggleTaskCategory(header) {
    header.classList.toggle('open');
    header.nextElementSibling.classList.toggle('open');
}

function toggleTask(item) {
    item.classList.toggle('checked');
    updateTaskCategoryCount(item.closest('.tasks-category'));
}

function updateTaskCategoryCount(category) {
    const total = category.querySelectorAll('.task-item').length;
    const checked = category.querySelectorAll('.task-item.checked').length;
    category.querySelector('.tasks-category-count').textContent = `${checked}/${total}`;
}

function handleVehicleSubmit(e) {
    e.preventDefault();

    const plate = document.getElementById('vPlaca').value.trim().toUpperCase();
    const client = document.getElementById('vCliente').value.trim().toUpperCase();
    const rut = document.getElementById('vRut').value.trim();
    const phone = document.getElementById('vTelefono').value.trim();
    const brand = document.getElementById('vMarca').value.trim();
    const model = document.getElementById('vModelo').value.trim();
    const year = document.getElementById('vAnio').value;
    const deliveryDate = document.getElementById('vFechaEntrega').value;
    const notes = document.getElementById('vNotas').value.trim();

    // Validaciones
    if (!validatePlate(plate)) {
        showNotification('error', 'Error', 'Formato de placa inválido. Use XXXX11 o XX1111');
        return;
    }

    if (rut && !validateRut(rut)) {
        showNotification('error', 'Error', 'RUT inválido');
        return;
    }

    // Recoger tareas seleccionadas
    const tasks = [];
    document.querySelectorAll('#tasksContainer .task-item.checked').forEach(item => {
        tasks.push({
            id: generateId(),
            name: item.querySelector('.task-name').textContent,
            completed: false,
            category: item.closest('.tasks-category').querySelector('.tasks-category-title').textContent
        });
    });

    if (tasks.length === 0) {
        showNotification('warning', 'Atención', 'Debe seleccionar al menos una tarea');
        return;
    }

    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));

    // Verificar si la placa ya existe
    const existing = vehicles.find(v => v.plate === plate && !v.completed);
    if (existing) {
        showNotification('error', 'Error', 'Ya existe un vehículo activo con esta placa');
        return;
    }

    const newVehicle = {
        id: generateId(),
        plate,
        client,
        rut,
        phone,
        brand,
        model,
        year,
        deliveryDate: formatDateDisplay(deliveryDate),
        deliveryDateInternal: deliveryDate,
        notes,
        tasks,
        completed: false,
        createdAt: formatDateDisplay(new Date()),
        createdAtInternal: formatDateInternal(new Date()),
        createdBy: currentUser.name,
        history: [{
            date: formatDateDisplay(new Date()),
            action: 'Vehículo ingresado al sistema',
            user: currentUser.name
        }]
    };

    vehicles.push(newVehicle);
    localStorage.setItem('pdm_vehicles', JSON.stringify(vehicles));

    showNotification('success', '¡Éxito!', `Vehículo ${plate} registrado correctamente`);
    clearVehicleForm();
    showPage('dashboard');
}

function clearVehicleForm() {
    document.getElementById('vehicleForm').reset();
    document.querySelectorAll('#tasksContainer .task-item.checked').forEach(item => {
        item.classList.remove('checked');
    });
    document.querySelectorAll('#tasksContainer .tasks-category-count').forEach(count => {
        const total = count.closest('.tasks-category').querySelectorAll('.task-item').length;
        count.textContent = `0/${total}`;
    });
}

function searchVehicles() {
    const searchTerm = document.getElementById('searchInput').value.trim().toUpperCase();
    const filterMarca = document.getElementById('filterMarca').value.trim().toLowerCase();
    const filterCliente = document.getElementById('filterCliente').value.trim().toUpperCase();
    const filterRut = document.getElementById('filterRut').value.trim();
    const filterEstado = document.getElementById('filterEstado').value;

    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));

    let filtered = vehicles.filter(v => {
        let match = true;
        if (searchTerm && !v.plate.includes(searchTerm)) match = false;
        if (filterMarca && !(`${v.brand} ${v.model}`.toLowerCase().includes(filterMarca))) match = false;
        if (filterCliente && !v.client.includes(filterCliente)) match = false;
        if (filterRut && !v.rut?.includes(filterRut)) match = false;
        if (filterEstado === 'activo' && (v.completed || calculateProgress(v.tasks) === 100)) match = false;
        if (filterEstado === 'completado' && !v.completed && calculateProgress(v.tasks) < 100) match = false;
        return match;
    });

    // Ordenar: activos por fecha entrega, completados por fecha creación descendente
    filtered.sort((a, b) => {
        const aComplete = a.completed || calculateProgress(a.tasks) === 100;
        const bComplete = b.completed || calculateProgress(b.tasks) === 100;
        
        if (aComplete && !bComplete) return 1;
        if (!aComplete && bComplete) return -1;
        
        if (!aComplete) {
            return new Date(a.deliveryDateInternal) - new Date(b.deliveryDateInternal);
        }
        return new Date(b.createdAtInternal) - new Date(a.createdAtInternal);
    });

    renderSearchResults(filtered);
}

function renderSearchResults(vehicles) {
    const container = document.getElementById('searchResults');

    if (vehicles.length === 0) {
        container.innerHTML = `
            <div class="empty-state glass" style="padding: 40px;">
                <div class="empty-state-icon">🔍</div>
                <p>No se encontraron vehículos</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        <th>Placa</th>
                        <th>Cliente</th>
                        <th>Marca/Modelo</th>
                        <th>Entrega</th>
                        <th>Avance</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    ${vehicles.map(v => {
                        const progress = calculateProgress(v.tasks);
                        const isComplete = v.completed || progress === 100;
                        let progressClass = 'low';
                        if (progress >= 80) progressClass = 'high';
                        else if (progress >= 50) progressClass = 'medium';

                        return `
                            <tr>
                                <td><strong>${v.plate}</strong></td>
                                <td>${v.client}</td>
                                <td>${v.brand || '-'} ${v.model || ''}</td>
                                <td>${formatDateDisplay(v.deliveryDateInternal)}</td>
                                <td>
                                    <div class="progress-bar" style="width: 80px;">
                                        <div class="progress-fill ${progressClass}" style="width: ${progress}%"></div>
                                    </div>
                                    <small>${progress}%</small>
                                </td>
                                <td>
                                    <span class="vehicle-status ${isComplete ? 'completed' : 'active'}">
                                        ${isComplete ? 'COMPLETADO' : 'EN PROCESO'}
                                    </span>
                                </td>
                                <td>
                                    <button class="btn btn-secondary btn-small" onclick="openVehicleModal('${v.id}')">
                                        Ver
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function openVehicleModal(vehicleId) {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    const vehicle = vehicles.find(v => v.id === vehicleId);
    if (!vehicle) return;

    editingVehicleId = vehicleId;
    const progress = calculateProgress(vehicle.tasks);
    const isComplete = vehicle.completed || progress === 100;

    document.getElementById('vehicleModalTitle').textContent = `Vehículo: ${vehicle.plate}`;
    
    let progressClass = 'low';
    if (progress >= 80) progressClass = 'high';
    else if (progress >= 50) progressClass = 'medium';

    const modalBody = document.getElementById('vehicleModalBody');
    modalBody.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
            <div>
                <p><strong>Cliente:</strong> ${vehicle.client}</p>
                ${vehicle.rut ? `<p><strong>RUT:</strong> ${vehicle.rut}</p>` : ''}
                ${vehicle.phone ? `<p><strong>Teléfono:</strong> ${vehicle.phone}</p>` : ''}
                ${vehicle.brand ? `<p><strong>Marca:</strong> ${vehicle.brand}</p>` : ''}
                ${vehicle.model ? `<p><strong>Modelo:</strong> ${vehicle.model}</p>` : ''}
                ${vehicle.year ? `<p><strong>Año:</strong> ${vehicle.year}</p>` : ''}
            </div>
            <div>
                <p><strong>Fecha Ingreso:</strong> ${vehicle.createdAt}</p>
                <p><strong>Ingresado por:</strong> ${vehicle.createdBy}</p>
                <div class="input-group" style="margin-top: 10px;">
                    <label>Fecha de Entrega</label>
                    <input type="date" id="editDeliveryDate" value="${vehicle.deliveryDateInternal}" ${isComplete ? 'disabled' : ''}>
                </div>
            </div>
        </div>

        <div class="progress-container" style="margin-bottom: 20px;">
            <div class="progress-label">
                <span>Avance Total</span>
                <span id="modalProgress">${progress}%</span>
            </div>
            <div class="progress-bar" style="height: 12px;">
                <div class="progress-fill ${progressClass}" id="modalProgressBar" style="width: ${progress}%"></div>
            </div>
        </div>

        ${vehicle.notes ? `<p style="margin-bottom: 20px;"><strong>Notas:</strong> ${vehicle.notes}</p>` : ''}

        <h4 style="margin-bottom: 15px;">📋 Tareas</h4>
        <div id="modalTasksContainer">
            ${renderModalTasks(vehicle.tasks, !isComplete)}
        </div>

        ${!isComplete ? `
            <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--glass-border);">
                <h4 style="margin-bottom: 15px;">➕ Agregar Nueva Tarea</h4>
                <div style="display: flex; gap: 10px;">
                    <select id="newTaskCategory" style="flex: 1; padding: 10px; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 8px; color: white;">
                        ${Object.keys(TASK_CATEGORIES).map(cat => `<option value="${cat}">${cat}</option>`).join('')}
                    </select>
                    <select id="newTaskName" style="flex: 2; padding: 10px; background: rgba(0,0,0,0.3); border: 1px solid var(--glass-border); border-radius: 8px; color: white;">
                        ${TASK_CATEGORIES[Object.keys(TASK_CATEGORIES)[0]].map(t => `<option value="${t}">${t}</option>`).join('')}
                    </select>
                    <button class="btn btn-success btn-small" onclick="addTaskToVehicle()">Agregar</button>
                </div>
            </div>
        ` : ''}

        <div class="vehicle-history" style="margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--glass-border);">
            <h4 style="margin-bottom: 15px;">📜 Historial</h4>
            ${vehicle.history?.map(h => `
                <div class="history-item">
                    <span class="history-date">${h.date}</span>
                    <span class="history-text">${h.action} ${h.user ? `- ${h.user}` : ''}</span>
                </div>
            `).join('') || '<p style="color: var(--text-secondary);">Sin historial</p>'}
        </div>
    `;

    // Event listener para cambiar categoría de nueva tarea
    const categorySelect = document.getElementById('newTaskCategory');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
            const taskSelect = document.getElementById('newTaskName');
            taskSelect.innerHTML = TASK_CATEGORIES[e.target.value].map(t => `<option value="${t}">${t}</option>`).join('');
        });
    }

    document.getElementById('vehicleModalSave').style.display = isComplete ? 'none' : '';

    openModal('vehicleModal');
}

function renderModalTasks(tasks, editable) {
    const grouped = {};
    tasks.forEach(t => {
        if (!grouped[t.category]) grouped[t.category] = [];
        grouped[t.category].push(t);
    });

    return Object.entries(grouped).map(([category, categoryTasks]) => `
        <div class="tasks-category" style="margin-bottom: 15px;">
            <div class="tasks-category-header open" onclick="toggleTaskCategory(this)">
                <span class="arrow" style="transform: rotate(90deg);">▶</span>
                <span class="tasks-category-title">${category}</span>
                <span class="tasks-category-count">${categoryTasks.filter(t => t.completed).length}/${categoryTasks.length}</span>
            </div>
            <div class="tasks-list open">
                ${categoryTasks.map(task => `
                    <div class="task-item ${task.completed ? 'checked' : ''}" 
                         onclick="${editable ? `toggleModalTask('${task.id}', this)` : ''}"
                         style="${editable ? 'cursor: pointer;' : ''}">
                        <div class="task-checkbox"></div>
                        <span class="task-name">${task.name}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function toggleModalTask(taskId, element) {
    element.classList.toggle('checked');
    updateTaskCategoryCount(element.closest('.tasks-category'));
    
    // Actualizar progreso visual
    const allTasks = document.querySelectorAll('#modalTasksContainer .task-item');
    const checkedTasks = document.querySelectorAll('#modalTasksContainer .task-item.checked');
    const progress = Math.round((checkedTasks.length / allTasks.length) * 100);
    
    document.getElementById('modalProgress').textContent = `${progress}%`;
    const progressBar = document.getElementById('modalProgressBar');
    progressBar.style.width = `${progress}%`;
    progressBar.className = 'progress-fill ' + (progress >= 80 ? 'high' : progress >= 50 ? 'medium' : 'low');
}

function addTaskToVehicle() {
    const category = document.getElementById('newTaskCategory').value;
    const taskName = document.getElementById('newTaskName').value;

    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    const vehicleIndex = vehicles.findIndex(v => v.id === editingVehicleId);
    
    if (vehicleIndex === -1) return;

    // Verificar si la tarea ya existe
    if (vehicles[vehicleIndex].tasks.some(t => t.name === taskName && t.category === category)) {
        showNotification('warning', 'Atención', 'Esta tarea ya existe en el vehículo');
        return;
    }

    const newTask = {
        id: generateId(),
        name: taskName,
        category: category,
        completed: false
    };

    vehicles[vehicleIndex].tasks.push(newTask);
    vehicles[vehicleIndex].history.push({
        date: formatDateDisplay(new Date()),
        action: `Tarea agregada: ${taskName}`,
        user: currentUser.name
    });

    localStorage.setItem('pdm_vehicles', JSON.stringify(vehicles));
    showNotification('success', 'Tarea Agregada', taskName);
    
    // Refrescar modal
    openVehicleModal(editingVehicleId);
}

function saveVehicleChanges() {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    const vehicleIndex = vehicles.findIndex(v => v.id === editingVehicleId);
    
    if (vehicleIndex === -1) return;

    const vehicle = vehicles[vehicleIndex];
    const newDeliveryDate = document.getElementById('editDeliveryDate').value;

    // Actualizar fecha de entrega si cambió
    if (newDeliveryDate !== vehicle.deliveryDateInternal) {
        vehicle.history.push({
            date: formatDateDisplay(new Date()),
            action: `Fecha de entrega cambiada de ${vehicle.deliveryDate} a ${formatDateDisplay(newDeliveryDate)}`,
            user: currentUser.name
        });
        vehicle.deliveryDate = formatDateDisplay(newDeliveryDate);
        vehicle.deliveryDateInternal = newDeliveryDate;
    }

    // Actualizar estado de tareas
    document.querySelectorAll('#modalTasksContainer .task-item').forEach(item => {
        const taskName = item.querySelector('.task-name').textContent;
        const isChecked = item.classList.contains('checked');
        const task = vehicle.tasks.find(t => t.name === taskName);
        
        if (task && task.completed !== isChecked) {
            const prevState = task.completed;
            task.completed = isChecked;
            
            vehicle.history.push({
                date: formatDateDisplay(new Date()),
                action: `Tarea "${taskName}" ${isChecked ? 'completada' : 'desmarcada'}`,
                user: currentUser.name
            });
        }
    });

    // Verificar si está completo
    const progress = calculateProgress(vehicle.tasks);
    if (progress === 100 && !vehicle.completed) {
        vehicle.completed = true;
        vehicle.completedAt = formatDateDisplay(new Date());
        vehicle.history.push({
            date: formatDateDisplay(new Date()),
            action: 'Vehículo marcado como COMPLETADO',
            user: currentUser.name
        });
    }

    localStorage.setItem('pdm_vehicles', JSON.stringify(vehicles));
    closeModal('vehicleModal');
    showNotification('success', '¡Guardado!', 'Cambios guardados correctamente');
    renderDashboard();
}

function showVehiclesList() {
    currentVehiclesTab = 'activos';
    renderVehiclesListModal();
    openModal('vehiclesListModal');
}

function switchVehiclesTab(tab) {
    currentVehiclesTab = tab;
    document.querySelectorAll('#vehiclesListModal .tab').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === tab);
    });
    renderVehiclesListModal();
}

function renderVehiclesListModal() {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    const container = document.getElementById('vehiclesListContent');

    let filtered;
    if (currentVehiclesTab === 'activos') {
        filtered = vehicles.filter(v => !v.completed && calculateProgress(v.tasks) < 100);
        filtered.sort((a, b) => new Date(a.deliveryDateInternal) - new Date(b.deliveryDateInternal));
    } else {
        filtered = vehicles.filter(v => v.completed || calculateProgress(v.tasks) === 100);
        filtered.sort((a, b) => new Date(b.createdAtInternal) - new Date(a.createdAtInternal));
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 40px;">
                <p>No hay vehículos ${currentVehiclesTab === 'activos' ? 'activos' : 'en el histórico'}</p>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(v => {
        const progress = calculateProgress(v.tasks);
        let progressClass = progress >= 80 ? 'high' : progress >= 50 ? 'medium' : 'low';

        return `
            <div class="vehicle-list-item" onclick="closeModal('vehiclesListModal'); openVehicleModal('${v.id}');">
                <div class="vehicle-list-plate">${v.plate}</div>
                <div class="vehicle-list-info">
                    <div>${v.client}</div>
                    <div class="vehicle-list-client">${v.brand || ''} ${v.model || ''} • ${formatDateDisplay(v.deliveryDateInternal)}</div>
                </div>
                <div class="vehicle-list-progress">
                    <div class="progress-bar">
                        <div class="progress-fill ${progressClass}" style="width: ${progress}%"></div>
                    </div>
                    <small style="text-align: center; display: block;">${progress}%</small>
                </div>
            </div>
        `;
    }).join('');
}

// ==================== PERSONAL ====================

function renderWorkers() {
    const users = JSON.parse(localStorage.getItem('pdm_users'));
    const tbody = document.getElementById('workersTable');

    tbody.innerHTML = users.map(u => `
        <tr>
            <td><strong>${u.name}</strong></td>
            <td>${u.username}</td>
            <td>
                <span class="vehicle-status ${u.role === 'admin' ? 'completed' : 'active'}">
                    ${u.role === 'admin' ? 'ADMINISTRADOR' : 'TRABAJADOR'}
                </span>
            </td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="showWorkerInfo(${u.id})">👁️ Info</button>
                <button class="btn btn-secondary btn-small" onclick="editWorker(${u.id})">✏️ Editar</button>
                ${u.id !== 1 ? `<button class="btn btn-danger btn-small" onclick="deleteWorker(${u.id})">🗑️</button>` : ''}
            </td>
        </tr>
    `).join('');
}

function showAddWorkerModal() {
    editingWorkerId = null;
    document.getElementById('workerModalTitle').textContent = 'Agregar Trabajador';
    document.getElementById('workerName').value = '';
    document.getElementById('workerUsername').value = '';
    document.getElementById('workerPassword').value = '';
    document.getElementById('workerPasswordConfirm').value = '';
    document.getElementById('workerRole').value = 'trabajador';
    document.getElementById('workerUsername').disabled = false;
    openModal('workerModal');
}

function editWorker(id) {
    const users = JSON.parse(localStorage.getItem('pdm_users'));
    const user = users.find(u => u.id === id);
    if (!user) return;

    editingWorkerId = id;
    document.getElementById('workerModalTitle').textContent = 'Editar Trabajador';
    document.getElementById('workerName').value = user.name;
    document.getElementById('workerUsername').value = user.username;
    document.getElementById('workerUsername').disabled = true;
    document.getElementById('workerPassword').value = '';
    document.getElementById('workerPasswordConfirm').value = '';
    document.getElementById('workerRole').value = user.role;
    openModal('workerModal');
}

function saveWorker() {
    const name = document.getElementById('workerName').value.trim();
    const username = document.getElementById('workerUsername').value.trim().toLowerCase();
    const password = document.getElementById('workerPassword').value;
    const passwordConfirm = document.getElementById('workerPasswordConfirm').value;
    const role = document.getElementById('workerRole').value;

    if (!name || !username) {
        showNotification('error', 'Error', 'Nombre y usuario son obligatorios');
        return;
    }

    if (!editingWorkerId && !password) {
        showNotification('error', 'Error', 'La contraseña es obligatoria');
        return;
    }

    if (password && password !== passwordConfirm) {
        showNotification('error', 'Error', 'Las contraseñas no coinciden');
        return;
    }

    const users = JSON.parse(localStorage.getItem('pdm_users'));

    if (editingWorkerId) {
        const index = users.findIndex(u => u.id === editingWorkerId);
        if (index !== -1) {
            users[index].name = name;
            users[index].role = role;
            if (password) users[index].password = password;
        }
        showNotification('success', '¡Actualizado!', 'Trabajador actualizado correctamente');
    } else {
        if (users.some(u => u.username.toLowerCase() === username)) {
            showNotification('error', 'Error', 'El usuario ya existe');
            return;
        }
        users.push({
            id: Date.now(),
            name,
            username,
            password,
            role
        });
        showNotification('success', '¡Agregado!', 'Trabajador agregado correctamente');
    }

    localStorage.setItem('pdm_users', JSON.stringify(users));
    closeModal('workerModal');
    renderWorkers();
}

function deleteWorker(id) {
    showConfirm('Eliminar Trabajador', '¿Está seguro de eliminar este trabajador?', () => {
        const users = JSON.parse(localStorage.getItem('pdm_users'));
        const filtered = users.filter(u => u.id !== id);
        localStorage.setItem('pdm_users', JSON.stringify(filtered));
        showNotification('success', '¡Eliminado!', 'Trabajador eliminado');
        renderWorkers();
    });
}

function showWorkerInfo(id) {
    const users = JSON.parse(localStorage.getItem('pdm_users'));
    const user = users.find(u => u.id === id);
    if (!user) return;

    const logs = JSON.parse(localStorage.getItem('pdm_logs')).filter(l => l.workerId === id);
    const totalMinutes = logs.reduce((sum, l) => sum + l.minutes, 0);

    document.getElementById('workerInfoContent').innerHTML = `
        <div style="text-align: center; margin-bottom: 20px;">
            <div class="user-avatar" style="width: 60px; height: 60px; font-size: 24px; margin: 0 auto 10px;">
                ${user.name.charAt(0).toUpperCase()}
            </div>
            <h3>${user.name}</h3>
            <p style="color: var(--cyan);">${user.role === 'admin' ? 'Administrador' : 'Trabajador'}</p>
        </div>
        
        <div style="background: var(--glass-bg); padding: 15px; border-radius: 10px; margin-bottom: 15px;">
            <p><strong>Usuario:</strong> ${user.username}</p>
            <p><strong>Contraseña:</strong> ${user.password}</p>
        </div>
        
        <div style="background: var(--glass-bg); padding: 15px; border-radius: 10px;">
            <p><strong>Tiempo total registrado:</strong> ${totalMinutes} minutos (${(totalMinutes/60).toFixed(1)} horas)</p>
            <p><strong>Sesiones registradas:</strong> ${logs.length}</p>
        </div>
    `;
    openModal('workerInfoModal');
}

// ==================== INVENTARIO ====================

function renderInventory() {
    const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));
    const search = document.getElementById('inventorySearch')?.value?.toLowerCase() || '';
    const category = document.getElementById('inventoryCategory')?.value || '';

    let filtered = inventory.filter(item => {
        let match = true;
        if (search && !item.name.toLowerCase().includes(search)) match = false;
        if (category && item.category !== category) match = false;
        return match;
    });

    const tbody = document.getElementById('inventoryTable');
    const isAdmin = currentUser.role === 'admin';

    tbody.innerHTML = filtered.map(item => `
        <tr>
            <td>${item.category}</td>
            <td><strong>${item.name}</strong></td>
            <td>
                <span style="color: ${item.stock < 5 ? 'var(--rojo)' : item.stock < 10 ? 'var(--amarillo)' : 'var(--verde)'}">
                    ${item.stock}
                </span>
            </td>
            <td>${item.unit || '-'}</td>
            <td>${item.supplier || '-'}</td>
            <td>${item.notes || '-'}</td>
            <td>
                ${isAdmin ? `
                    <button class="btn btn-secondary btn-small" onclick="editInventoryItem('${item.id}')">✏️</button>
                    <button class="btn btn-danger btn-small" onclick="deleteInventoryItem('${item.id}')">🗑️</button>
                ` : `
                    <button class="btn btn-secondary btn-small" onclick="useInventoryItem('${item.id}')">Usar</button>
                `}
            </td>
        </tr>
    `).join('');

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 30px;">No hay items en el inventario</td></tr>';
    }
}

function showAddInventoryModal() {
    editingInventoryId = null;
    document.getElementById('inventoryModalTitle').textContent = 'Agregar Item';
    document.getElementById('invCategory').value = 'Herramientas';
    document.getElementById('invName').value = '';
    document.getElementById('invStock').value = '';
    document.getElementById('invUnit').value = '';
    document.getElementById('invNotes').value = '';
    
    // Cargar proveedores
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    document.getElementById('invSupplier').innerHTML = '<option value="">Sin proveedor</option>' +
        suppliers.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
    
    openModal('inventoryModal');
}

function editInventoryItem(id) {
    const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));
    const item = inventory.find(i => i.id === id);
    if (!item) return;

    editingInventoryId = id;
    document.getElementById('inventoryModalTitle').textContent = 'Editar Item';
    document.getElementById('invCategory').value = item.category;
    document.getElementById('invName').value = item.name;
    document.getElementById('invStock').value = item.stock;
    document.getElementById('invUnit').value = item.unit || '';
    document.getElementById('invNotes').value = item.notes || '';
    
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    document.getElementById('invSupplier').innerHTML = '<option value="">Sin proveedor</option>' +
        suppliers.map(s => `<option value="${s.name}" ${s.name === item.supplier ? 'selected' : ''}>${s.name}</option>`).join('');

    openModal('inventoryModal');
}

function saveInventoryItem() {
    const category = document.getElementById('invCategory').value;
    const name = document.getElementById('invName').value.trim();
    const stock = parseInt(document.getElementById('invStock').value) || 0;
    const unit = document.getElementById('invUnit').value.trim();
    const supplier = document.getElementById('invSupplier').value;
    const notes = document.getElementById('invNotes').value.trim();

    if (!name) {
        showNotification('error', 'Error', 'El nombre es obligatorio');
        return;
    }

    const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));

    if (editingInventoryId) {
        const index = inventory.findIndex(i => i.id === editingInventoryId);
        if (index !== -1) {
            inventory[index] = { ...inventory[index], category, name, stock, unit, supplier, notes };
        }
        showNotification('success', '¡Actualizado!', 'Item actualizado');
    } else {
        inventory.push({
            id: generateId(),
            category,
            name,
            stock,
            unit,
            supplier,
            notes
        });
        showNotification('success', '¡Agregado!', 'Item agregado al inventario');
    }

    localStorage.setItem('pdm_inventory', JSON.stringify(inventory));
    closeModal('inventoryModal');
    renderInventory();
}

function deleteInventoryItem(id) {
    showConfirm('Eliminar Item', '¿Está seguro de eliminar este item?', () => {
        const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));
        const filtered = inventory.filter(i => i.id !== id);
        localStorage.setItem('pdm_inventory', JSON.stringify(filtered));
        showNotification('success', '¡Eliminado!', 'Item eliminado del inventario');
        renderInventory();
    });
}

function useInventoryItem(id) {
    const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));
    const item = inventory.find(i => i.id === id);
    if (!item) return;

    useInventoryItemId = id;
    document.getElementById('useInventoryInfo').innerHTML = `
        <strong>${item.name}</strong><br>
        Stock actual: ${item.stock} ${item.unit || 'unidades'}
    `;
    document.getElementById('useQuantity').max = item.stock;
    document.getElementById('useQuantity').value = 1;
    openModal('useInventoryModal');
}

function confirmUseInventory() {
    const quantity = parseInt(document.getElementById('useQuantity').value) || 1;
    const inventory = JSON.parse(localStorage.getItem('pdm_inventory'));
    const index = inventory.findIndex(i => i.id === useInventoryItemId);

    if (index === -1) return;

    if (quantity > inventory[index].stock) {
        showNotification('error', 'Error', 'No hay suficiente stock');
        return;
    }

    inventory[index].stock -= quantity;
    localStorage.setItem('pdm_inventory', JSON.stringify(inventory));
    
    closeModal('useInventoryModal');
    showNotification('success', 'Stock Actualizado', `Se restó ${quantity} del inventario`);
    renderInventory();
}

// ==================== PROVEEDORES ====================

function renderSuppliers() {
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    const search = document.getElementById('supplierSearch')?.value?.toLowerCase() || '';

    let filtered = suppliers.filter(s => {
        if (search && !s.name.toLowerCase().includes(search)) return false;
        return true;
    });

    const tbody = document.getElementById('suppliersTable');
    
    tbody.innerHTML = filtered.map(s => `
        <tr>
            <td><strong>${s.name}</strong></td>
            <td>${s.contact || '-'}</td>
            <td>${s.phone || '-'}</td>
            <td>${s.email || '-'}</td>
            <td>${s.products || '-'}</td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="editSupplier('${s.id}')">✏️</button>
                <button class="btn btn-danger btn-small" onclick="deleteSupplier('${s.id}')">🗑️</button>
            </td>
        </tr>
    `).join('');

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 30px;">No hay proveedores registrados</td></tr>';
    }
}

function showAddSupplierModal() {
    editingSupplierId = null;
    document.getElementById('supplierModalTitle').textContent = 'Agregar Proveedor';
    document.getElementById('suppName').value = '';
    document.getElementById('suppContact').value = '';
    document.getElementById('suppPhone').value = '';
    document.getElementById('suppEmail').value = '';
    document.getElementById('suppProducts').value = '';
    document.getElementById('suppNotes').value = '';
    openModal('supplierModal');
}

function editSupplier(id) {
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    const supplier = suppliers.find(s => s.id === id);
    if (!supplier) return;

    editingSupplierId = id;
    document.getElementById('supplierModalTitle').textContent = 'Editar Proveedor';
    document.getElementById('suppName').value = supplier.name;
    document.getElementById('suppContact').value = supplier.contact || '';
    document.getElementById('suppPhone').value = supplier.phone || '';
    document.getElementById('suppEmail').value = supplier.email || '';
    document.getElementById('suppProducts').value = supplier.products || '';
    document.getElementById('suppNotes').value = supplier.notes || '';
    openModal('supplierModal');
}

function saveSupplier() {
    const name = document.getElementById('suppName').value.trim();
    const contact = document.getElementById('suppContact').value.trim();
    const phone = document.getElementById('suppPhone').value.trim();
    const email = document.getElementById('suppEmail').value.trim();
    const products = document.getElementById('suppProducts').value.trim();
    const notes = document.getElementById('suppNotes').value.trim();

    if (!name) {
        showNotification('error', 'Error', 'El nombre es obligatorio');
        return;
    }

    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));

    if (editingSupplierId) {
        const index = suppliers.findIndex(s => s.id === editingSupplierId);
        if (index !== -1) {
            suppliers[index] = { ...suppliers[index], name, contact, phone, email, products, notes };
        }
        showNotification('success', '¡Actualizado!', 'Proveedor actualizado');
    } else {
        suppliers.push({
            id: generateId(),
            name,
            contact,
            phone,
            email,
            products,
            notes
        });
        showNotification('success', '¡Agregado!', 'Proveedor agregado');
    }

    localStorage.setItem('pdm_suppliers', JSON.stringify(suppliers));
    closeModal('supplierModal');
    renderSuppliers();
}

function deleteSupplier(id) {
    showConfirm('Eliminar Proveedor', '¿Está seguro de eliminar este proveedor?', () => {
        const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
        const filtered = suppliers.filter(s => s.id !== id);
        localStorage.setItem('pdm_suppliers', JSON.stringify(filtered));
        showNotification('success', '¡Eliminado!', 'Proveedor eliminado');
        renderSuppliers();
    });
}

// ==================== TURNOS ====================

function renderShifts() {
    const shifts = JSON.parse(localStorage.getItem('pdm_shifts'));
    const calendar = document.getElementById('shiftsCalendar');
    
    // Generar próximos 14 días
    const days = [];
    const today = new Date();
    
    for (let i = 0; i < 14; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        days.push(date);
    }

    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

    calendar.innerHTML = days.map(date => {
        const dateStr = formatDateInternal(date);
        const dayShifts = shifts.filter(s => s.date === dateStr);
        
        return `
            <div class="shift-day">
                <div class="shift-day-header">${dayNames[date.getDay()]}</div>
                <div class="shift-day-number">${date.getDate()}</div>
                ${dayShifts.map(s => `<div class="shift-worker">${s.workerName}<br><small>${s.type}</small></div>`).join('')}
            </div>
        `;
    }).join('');
}

function showAddShiftModal() {
    const users = JSON.parse(localStorage.getItem('pdm_users')).filter(u => u.role === 'trabajador');
    document.getElementById('shiftWorker').innerHTML = users.map(u => 
        `<option value="${u.id}" data-name="${u.name}">${u.name}</option>`
    ).join('');
    
    document.getElementById('shiftDate').value = formatDateInternal(new Date());
    document.getElementById('shiftType').value = 'Completo';
    openModal('shiftModal');
}

function saveShift() {
    const workerSelect = document.getElementById('shiftWorker');
    const workerId = parseInt(workerSelect.value);
    const workerName = workerSelect.options[workerSelect.selectedIndex].dataset.name;
    const date = document.getElementById('shiftDate').value;
    const type = document.getElementById('shiftType').value;

    if (!workerId || !date) {
        showNotification('error', 'Error', 'Complete todos los campos');
        return;
    }

    const shifts = JSON.parse(localStorage.getItem('pdm_shifts'));
    
    // Verificar si ya existe un turno para ese trabajador en esa fecha
    const existing = shifts.findIndex(s => s.workerId === workerId && s.date === date);
    if (existing !== -1) {
        shifts[existing] = { ...shifts[existing], type };
        showNotification('info', 'Actualizado', 'Turno actualizado');
    } else {
        shifts.push({
            id: generateId(),
            workerId,
            workerName,
            date,
            type
        });
        showNotification('success', '¡Asignado!', `Turno asignado a ${workerName}`);
    }

    localStorage.setItem('pdm_shifts', JSON.stringify(shifts));
    closeModal('shiftModal');
    renderShifts();
}

// ==================== LOGS ====================

function renderLogs() {
    const logs = JSON.parse(localStorage.getItem('pdm_logs'));
    const tbody = document.getElementById('logsTable');

    logs.sort((a, b) => new Date(b.dateInternal || b.date) - new Date(a.dateInternal || a.date));

    tbody.innerHTML = logs.map(log => `
        <tr>
            <td>${log.date}</td>
            <td>${log.worker}</td>
            <td><strong>${log.minutes}</strong> min (${(log.minutes/60).toFixed(1)}h)</td>
            <td>${log.startTime || '-'}</td>
            <td>${log.endTime || '-'}</td>
        </tr>
    `).join('');

    if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 30px;">No hay logs registrados</td></tr>';
    }
}

// ==================== BACKUP ====================

function exportData() {
    const data = {
        exportDate: new Date().toISOString(),
        version: '1.0',
        users: JSON.parse(localStorage.getItem('pdm_users')),
        vehicles: JSON.parse(localStorage.getItem('pdm_vehicles')),
        inventory: JSON.parse(localStorage.getItem('pdm_inventory')),
        suppliers: JSON.parse(localStorage.getItem('pdm_suppliers')),
        shifts: JSON.parse(localStorage.getItem('pdm_shifts')),
        logs: JSON.parse(localStorage.getItem('pdm_logs'))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pdmotors_backup_${formatDateInternal(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showNotification('success', '¡Exportado!', 'Backup descargado correctamente');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);

            showConfirm('Importar Datos', '¿Está seguro? Esto reemplazará TODOS los datos actuales.', () => {
                if (data.users) localStorage.setItem('pdm_users', JSON.stringify(data.users));
                if (data.vehicles) localStorage.setItem('pdm_vehicles', JSON.stringify(data.vehicles));
                if (data.inventory) localStorage.setItem('pdm_inventory', JSON.stringify(data.inventory));
                if (data.suppliers) localStorage.setItem('pdm_suppliers', JSON.stringify(data.suppliers));
                if (data.shifts) localStorage.setItem('pdm_shifts', JSON.stringify(data.shifts));
                if (data.logs) localStorage.setItem('pdm_logs', JSON.stringify(data.logs));

                showNotification('success', '¡Importado!', 'Datos restaurados correctamente');
                showPage('dashboard');
            });
        } catch (error) {
            showNotification('error', 'Error', 'Archivo JSON inválido');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ==================== PERFIL ====================

function changePassword() {
    const newPass = document.getElementById('newPassword').value;
    const confirmPass = document.getElementById('confirmPassword').value;

    if (!newPass) {
        showNotification('error', 'Error', 'Ingrese la nueva contraseña');
        return;
    }

    if (newPass !== confirmPass) {
        showNotification('error', 'Error', 'Las contraseñas no coinciden');
        return;
    }

    const users = JSON.parse(localStorage.getItem('pdm_users'));
    const index = users.findIndex(u => u.id === currentUser.id);
    
    if (index !== -1) {
        users[index].password = newPass;
        localStorage.setItem('pdm_users', JSON.stringify(users));
        
        currentUser.password = newPass;
        localStorage.setItem('pdm_currentUser', JSON.stringify(currentUser));
        
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        
        showNotification('success', '¡Actualizado!', 'Contraseña cambiada correctamente');
    }
}

// ==================== PROVEEDORES ====================

function renderSuppliers() {
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    const search = document.getElementById('supplierSearch')?.value?.toLowerCase() || '';

    let filtered = suppliers.filter(s => !search || s.name.toLowerCase().includes(search));

    const tbody = document.getElementById('suppliersTable');
    
    tbody.innerHTML = filtered.map(s => `
        <tr>
            <td><strong>${s.name}</strong></td>
            <td>${s.contact || '-'}</td>
            <td>${s.phone || '-'}</td>
            <td>${s.email || '-'}</td>
            <td>${s.products || '-'}</td>
            <td>
                <button class="btn btn-secondary btn-small" onclick="editSupplier('${s.id}')">✏️</button>
                <button class="btn btn-danger btn-small" onclick="deleteSupplier('${s.id}')">🗑️</button>
            </td>
        </tr>
    `).join('');

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 30px;">No hay proveedores</td></tr>';
    }
}

function showAddSupplierModal() {
    editingSupplierId = null;
    document.getElementById('supplierModalTitle').textContent = 'Agregar Proveedor';
    document.getElementById('suppName').value = '';
    document.getElementById('suppContact').value = '';
    document.getElementById('suppPhone').value = '';
    document.getElementById('suppEmail').value = '';
    document.getElementById('suppProducts').value = '';
    document.getElementById('suppNotes').value = '';
    openModal('supplierModal');
}

function editSupplier(id) {
    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
    const supplier = suppliers.find(s => s.id === id);
    if (!supplier) return;

    editingSupplierId = id;
    document.getElementById('supplierModalTitle').textContent = 'Editar Proveedor';
    document.getElementById('suppName').value = supplier.name;
    document.getElementById('suppContact').value = supplier.contact || '';
    document.getElementById('suppPhone').value = supplier.phone || '';
    document.getElementById('suppEmail').value = supplier.email || '';
    document.getElementById('suppProducts').value = supplier.products || '';
    document.getElementById('suppNotes').value = supplier.notes || '';
    openModal('supplierModal');
}

function saveSupplier() {
    const name = document.getElementById('suppName').value.trim();
    const contact = document.getElementById('suppContact').value.trim();
    const phone = document.getElementById('suppPhone').value.trim();
    const email = document.getElementById('suppEmail').value.trim();
    const products = document.getElementById('suppProducts').value.trim();
    const notes = document.getElementById('suppNotes').value.trim();

    if (!name) {
        showNotification('error', 'Error', 'El nombre es obligatorio');
        return;
    }

    const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));

    if (editingSupplierId) {
        const index = suppliers.findIndex(s => s.id === editingSupplierId);
        if (index !== -1) {
            suppliers[index] = { ...suppliers[index], name, contact, phone, email, products, notes };
        }
        showNotification('success', '¡Actualizado!', 'Proveedor actualizado');
    } else {
        suppliers.push({ id: generateId(), name, contact, phone, email, products, notes });
        showNotification('success', '¡Agregado!', 'Proveedor agregado');
    }

    localStorage.setItem('pdm_suppliers', JSON.stringify(suppliers));
    closeModal('supplierModal');
    renderSuppliers();
}

function deleteSupplier(id) {
    showConfirm('Eliminar Proveedor', '¿Está seguro?', () => {
        const suppliers = JSON.parse(localStorage.getItem('pdm_suppliers'));
        localStorage.setItem('pdm_suppliers', JSON.stringify(suppliers.filter(s => s.id !== id)));
        showNotification('success', '¡Eliminado!', 'Proveedor eliminado');
        renderSuppliers();
    });
}

// ==================== TURNOS ====================

function renderShifts() {
    const shifts = JSON.parse(localStorage.getItem('pdm_shifts'));
    const calendar = document.getElementById('shiftsCalendar');
    
    const days = [];
    const today = new Date();
    
    for (let i = 0; i < 14; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        days.push(date);
    }

    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

    calendar.innerHTML = days.map(date => {
        const dateStr = formatDateInternal(date);
        const dayShifts = shifts.filter(s => s.date === dateStr);
        
        return `
            <div class="shift-day">
                <div class="shift-day-header">${dayNames[date.getDay()]}</div>
                <div class="shift-day-number">${date.getDate()}</div>
                ${dayShifts.map(s => `<div class="shift-worker">${s.workerName}<br><small>${s.type}</small></div>`).join('')}
            </div>
        `;
    }).join('');
}

function showAddShiftModal() {
    const users = JSON.parse(localStorage.getItem('pdm_users')).filter(u => u.role === 'trabajador');
    document.getElementById('shiftWorker').innerHTML = users.map(u => 
        `<option value="${u.id}" data-name="${u.name}">${u.name}</option>`
    ).join('');
    
    document.getElementById('shiftDate').value = formatDateInternal(new Date());
    document.getElementById('shiftType').value = 'Completo';
    openModal('shiftModal');
}

function saveShift() {
    const workerSelect = document.getElementById('shiftWorker');
    const workerId = parseInt(workerSelect.value);
    const workerName = workerSelect.options[workerSelect.selectedIndex]?.dataset?.name;
    const date = document.getElementById('shiftDate').value;
    const type = document.getElementById('shiftType').value;

    if (!workerId || !date) {
        showNotification('error', 'Error', 'Complete todos los campos');
        return;
    }

    const shifts = JSON.parse(localStorage.getItem('pdm_shifts'));
    
    const existing = shifts.findIndex(s => s.workerId === workerId && s.date === date);
    if (existing !== -1) {
        shifts[existing] = { ...shifts[existing], type };
        showNotification('info', 'Actualizado', 'Turno actualizado');
    } else {
        shifts.push({ id: generateId(), workerId, workerName, date, type });
        showNotification('success', '¡Asignado!', `Turno asignado`);
    }

    localStorage.setItem('pdm_shifts', JSON.stringify(shifts));
    closeModal('shiftModal');
    renderShifts();
}

// ==================== LOGS ====================

function renderLogs() {
    const logs = JSON.parse(localStorage.getItem('pdm_logs'));
    const tbody = document.getElementById('logsTable');

    logs.sort((a, b) => new Date(b.dateInternal || b.date) - new Date(a.dateInternal || a.date));

    tbody.innerHTML = logs.map(log => `
        <tr>
            <td>${log.date}</td>
            <td>${log.worker}</td>
            <td><strong>${log.minutes}</strong> min</td>
            <td>${log.startTime || '-'}</td>
            <td>${log.endTime || '-'}</td>
        </tr>
    `).join('');

    if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 30px;">No hay logs</td></tr>';
    }
}

// ==================== BACKUP Y EXPORTACIÓN ====================

function exportData() {
    const data = {
        exportDate: new Date().toISOString(),
        version: '2.0',
        users: JSON.parse(localStorage.getItem('pdm_users')),
        vehicles: JSON.parse(localStorage.getItem('pdm_vehicles')),
        inventory: JSON.parse(localStorage.getItem('pdm_inventory')),
        suppliers: JSON.parse(localStorage.getItem('pdm_suppliers')),
        shifts: JSON.parse(localStorage.getItem('pdm_shifts')),
        logs: JSON.parse(localStorage.getItem('pdm_logs')),
        workLogs: JSON.parse(localStorage.getItem('pdm_workLogs'))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pdmotors_backup_${formatDateInternal(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showNotification('success', '¡Exportado!', 'Backup JSON descargado');
}

function exportCSV() {
    const vehicles = JSON.parse(localStorage.getItem('pdm_vehicles'));
    
    const headers = [
        'Placa', 'Cliente', 'RUT', 'Telefono', 'Marca', 'Modelo', 'Año',
        'Fecha Ingreso', 'Fecha Entrega', 'Avance %', 'Tareas Total', 'Tareas Completadas',
        'Costo Estimado', 'Gastos Extra', 'Total Abonado', 'Deuda', 'Estado', 'Ultima Modificacion'
    ];

    const rows = vehicles.map(v => {
        const progress = calculateProgress(v.tasks);
        const debt = calculateDebt(v);
        const totalExpenses = (v.expenses || []).reduce((sum, e) => sum + (e.amount || 0), 0);
        const totalPayments = (v.payments || []).reduce((sum, p) => sum + (p.amount || 0), 0);
        const completedTasks = (v.tasks || []).filter(t => t.completed).length;
        const lastHistory = v.history && v.history.length > 0 ? v.history[v.history.length - 1] : null;
        
        let estado = 'En Proceso';
        if (v.delivered) estado = 'Entregado';
        else if (progress === 100 && debt <= 0) estado = 'Listo Entrega';
        else if (progress === 100) estado = 'Pago Pendiente';

        return [
            v.plate, v.client, v.rut || '', v.phone || '', v.brand || '', v.model || '', v.year || '',
            v.createdAtDisplay || formatDateDisplay(v.createdAt), formatDateDisplay(v.deliveryDateInternal),
            progress, (v.tasks || []).length, completedTasks,
            v.estimatedCost || 0, totalExpenses, totalPayments, Math.max(0, debt),
            estado, lastHistory ? formatDateTime(lastHistory.date) : ''
        ];
    });

    let csvContent = '\uFEFF';
    csvContent += headers.join(';') + '\n';
    rows.forEach(row => {
        csvContent += row.map(cell => {
            const str = String(cell).replace(/"/g, '""');
            return str.includes(';') || str.includes('"') || str.includes('\n') ? `"${str}"` : str;
        }).join(';') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pdmotors_reporte_${formatDateInternal(new Date())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showNotification('success', '¡Exportado!', 'Reporte CSV descargado');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            showConfirm('Importar Datos', '¿Está seguro? Esto reemplazará TODOS los datos actuales.', () => {
                if (data.users) localStorage.setItem('pdm_users', JSON.stringify(data.users));
                if (data.vehicles) localStorage.setItem('pdm_vehicles', JSON.stringify(data.vehicles));
                if (data.inventory) localStorage.setItem('pdm_inventory', JSON.stringify(data.inventory));
                if (data.suppliers) localStorage.setItem('pdm_suppliers', JSON.stringify(data.suppliers));
                if (data.shifts) localStorage.setItem('pdm_shifts', JSON.stringify(data.shifts));
                if (data.logs) localStorage.setItem('pdm_logs', JSON.stringify(data.logs));
                if (data.workLogs) localStorage.setItem('pdm_workLogs', JSON.stringify(data.workLogs));
                showNotification('success', '¡Importado!', 'Datos restaurados correctamente');
                showPage('dashboard');
            });
        } catch (error) {
            showNotification('error', 'Error', 'Archivo JSON inválido');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ==================== SINCRONIZACIÓN ====================

function generateShareLink() {
    try {
        const data = {
            v: '2.0',
            users: JSON.parse(localStorage.getItem('pdm_users')),
            vehicles: JSON.parse(localStorage.getItem('pdm_vehicles')),
            inventory: JSON.parse(localStorage.getItem('pdm_inventory')),
            suppliers: JSON.parse(localStorage.getItem('pdm_suppliers')),
            shifts: JSON.parse(localStorage.getItem('pdm_shifts')),
            logs: JSON.parse(localStorage.getItem('pdm_logs')),
            workLogs: JSON.parse(localStorage.getItem('pdm_workLogs'))
        };

        const jsonStr = JSON.stringify(data);
        const encoded = btoa(unescape(encodeURIComponent(jsonStr)));
        
        if (encoded.length > 50000) {
            showNotification('warning', 'Datos muy grandes', 'Use exportar JSON en su lugar');
            return;
        }

        const link = window.location.origin + window.location.pathname + '?data=' + encoded;
        document.getElementById('shareLink').value = link;
        document.getElementById('shareLinkContainer').style.display = 'block';
        showNotification('success', 'Link Generado', 'Copie y comparta el link');
    } catch (error) {
        showNotification('error', 'Error', 'No se pudo generar el link');
    }
}

function copyShareLink() {
    const linkInput = document.getElementById('shareLink');
    linkInput.select();
    document.execCommand('copy');
    showNotification('success', '¡Copiado!', 'Link copiado al portapapeles');
}

function checkURLParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const dataParam = urlParams.get('data');
    
    if (dataParam) {
        try {
            const jsonStr = decodeURIComponent(escape(atob(dataParam)));
            const data = JSON.parse(jsonStr);
            
            showConfirm('Importar desde Link', '¿Desea importar los datos del link?', () => {
                if (data.users) localStorage.setItem('pdm_users', JSON.stringify(data.users));
                if (data.vehicles) localStorage.setItem('pdm_vehicles', JSON.stringify(data.vehicles));
                if (data.inventory) localStorage.setItem('pdm_inventory', JSON.stringify(data.inventory));
                if (data.suppliers) localStorage.setItem('pdm_suppliers', JSON.stringify(data.suppliers));
                if (data.shifts) localStorage.setItem('pdm_shifts', JSON.stringify(data.shifts));
                if (data.logs) localStorage.setItem('pdm_logs', JSON.stringify(data.logs));
                if (data.workLogs) localStorage.setItem('pdm_workLogs', JSON.stringify(data.workLogs));
                window.history.replaceState({}, document.title, window.location.pathname);
                showNotification('success', '¡Importado!', 'Datos cargados desde el link');
                location.reload();
            });
        } catch (error) {
            showNotification('error', 'Error', 'Link inválido');
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }
}

// ==================== INICIALIZACIÓN FINAL ====================

window.addEventListener('load', () => {
    setInterval(updateCurrentDate, 60000);
    setInterval(() => {
        if (currentUser) checkDeliveryAlerts();
    }, 300000);
});
