// Todo list application
class TodoApp {
    constructor() {
        this.todos = [];
        this.draggedElement = null;
        this.draggedIndex = null;
        this.swipeState = {
            activeItem: null,
            mouseStartX: 0,
            mouseStartY: 0,
            isSwiping: false,
            isDragOperation: false
        };
        
        this.init();
    }

    init() {
        // Load todos from localStorage
        this.loadTodos();
        
        // Setup event listeners
        document.getElementById('addBtn').addEventListener('click', () => this.addTodo());
        document.getElementById('todoInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addTodo();
            }
        });

        // Setup document-level mouse listeners for swipe-to-delete (only once)
        this.setupDocumentMouseListeners();

        // Render existing todos
        this.renderTodos();
    }

    setupDocumentMouseListeners() {
        // Use document-level listeners for mouse move/up to track outside item boundaries
        document.addEventListener('mousemove', (e) => {
            if (!this.swipeState.activeItem || !this.swipeState.activeItem.dataset.swipeStart) return;
            if (this.swipeState.isDragOperation) return;
            
            const item = this.swipeState.activeItem;
            const diffX = e.clientX - this.swipeState.mouseStartX;
            const diffY = Math.abs(e.clientY - this.swipeState.mouseStartY);
            
            // Only allow horizontal swiping (more horizontal than vertical movement)
            if (diffX < 0 && Math.abs(diffX) > diffY && Math.abs(diffX) > 5) {
                this.swipeState.isSwiping = true;
                // Prevent drag-and-drop when swiping horizontally
                item.draggable = false;
                e.preventDefault();
                const translateX = Math.max(diffX, -100); // Max 100px left
                item.style.transform = `translateX(${translateX}px)`;
                item.style.opacity = 1 + (translateX / 100) * 0.5; // Fade as you swipe
            } else if (diffY > 10 && diffY > Math.abs(diffX)) {
                // If moving vertically more than horizontally, it's a drag operation
                this.swipeState.isDragOperation = true;
                item.draggable = true;
                item.style.transform = '';
                item.style.opacity = '';
                delete item.dataset.swipeStart;
            }
        });

        document.addEventListener('mouseup', (e) => {
            if (!this.swipeState.activeItem || !this.swipeState.activeItem.dataset.swipeStart) return;
            
            const item = this.swipeState.activeItem;
            const diffX = e.clientX - this.swipeState.mouseStartX;
            
            // Reset transform and draggable
            item.style.transform = '';
            item.style.opacity = '';
            item.draggable = true;
            delete item.dataset.swipeStart;

            // If swiped left more than 100px, delete the item
            if (this.swipeState.isSwiping && !this.swipeState.isDragOperation && diffX < -100) {
                const id = parseInt(item.dataset.id);
                this.deleteTodo(id);
            }
            
            // Reset swipe state
            this.swipeState.activeItem = null;
            this.swipeState.isSwiping = false;
            this.swipeState.isDragOperation = false;
        });
    }

    addTodo() {
        const input = document.getElementById('todoInput');
        const dueDateInput = document.getElementById('dueDateInput');
        const text = input.value.trim();
        const dueDate = dueDateInput.value;

        if (text === '') {
            alert('Please enter a task!');
            return;
        }

        const todo = {
            id: Date.now(),
            text: text,
            completed: false,
            dueDate: dueDate || null
        };

        this.todos.push(todo);
        input.value = '';
        dueDateInput.value = '';
        
        this.saveTodos();
        this.renderTodos();
    }

    deleteTodo(id) {
        this.todos = this.todos.filter(todo => todo.id !== id);
        this.saveTodos();
        this.renderTodos();
    }

    toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            todo.completed = !todo.completed;
            this.saveTodos();
            this.renderTodos();
        }
    }

    renderTodos() {
        const todoList = document.getElementById('todoList');
        
        if (this.todos.length === 0) {
            todoList.innerHTML = '<div class="empty-state">No tasks yet.</div>';
            return;
        }

        todoList.innerHTML = this.todos.map((todo, index) => {
            const dueDateDisplay = todo.dueDate ? this.formatDueDate(todo.dueDate) : '';
            const dueDateClass = todo.dueDate ? this.getDueDateClass(todo.dueDate) : '';
            
            return `
                <div class="todo-item ${todo.completed ? 'completed' : ''}" 
                     draggable="true" 
                     data-id="${todo.id}"
                     data-index="${index}">
                    <input type="checkbox" 
                           class="todo-checkbox" 
                           ${todo.completed ? 'checked' : ''}
                           onchange="todoApp.toggleTodo(${todo.id})">
                    <span class="todo-text">${this.escapeHtml(todo.text)}</span>
                    ${dueDateDisplay ? `<span class="todo-due-date ${dueDateClass}">${dueDateDisplay}</span>` : ''}
                </div>
            `;
        }).join('');

        // Setup drag and drop
        this.setupDragAndDrop();
        // Setup swipe to delete
        this.setupSwipeToDelete();
    }

    setupDragAndDrop() {
        const container = document.getElementById('todoList');
        const items = document.querySelectorAll('.todo-item');
        
        items.forEach(item => {
            let dragStartY = 0;
            let isHorizontalSwipe = false;

            item.addEventListener('mousedown', (e) => {
                // Store initial Y position to detect direction
                if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
                    dragStartY = e.clientY;
                }
            });

            item.addEventListener('dragstart', (e) => {
                // Prevent drag if it's a horizontal swipe
                if (isHorizontalSwipe || item.dataset.swipeStart) {
                    e.preventDefault();
                    return false;
                }
                
                this.draggedElement = item;
                this.draggedIndex = parseInt(item.dataset.index);
                item.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            });

            item.addEventListener('dragend', (e) => {
                item.classList.remove('dragging');
                isHorizontalSwipe = false;
                
                // Recalculate indices and reorder
                const newOrder = Array.from(container.querySelectorAll('.todo-item'))
                    .map(el => parseInt(el.dataset.id))
                    .map(id => this.todos.find(t => t.id === id))
                    .filter(t => t !== undefined);
                
                this.todos = newOrder;
                this.saveTodos();
                this.renderTodos();
            });
        });

        container.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            
            const dragging = document.querySelector('.dragging');
            if (!dragging) return;
            
            const afterElement = this.getDragAfterElement(container, e.clientY);
            
            if (afterElement == null) {
                container.appendChild(dragging);
            } else {
                container.insertBefore(dragging, afterElement);
            }
        });
    }

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.todo-item:not(.dragging)')];
        
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    setupSwipeToDelete() {
        const items = document.querySelectorAll('.todo-item');
        
        items.forEach(item => {
            let touchStartX = 0;
            let touchEndX = 0;
            let isSwiping = false;

            // Touch events for mobile
            item.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
                isSwiping = false;
            }, { passive: true });

            item.addEventListener('touchmove', (e) => {
                const currentX = e.changedTouches[0].screenX;
                const diffX = currentX - touchStartX;
                
                // Only allow swiping left
                if (diffX < 0) {
                    isSwiping = true;
                    const translateX = Math.max(diffX, -100); // Max 100px left
                    item.style.transform = `translateX(${translateX}px)`;
                    item.style.opacity = 1 + (translateX / 100) * 0.5; // Fade as you swipe
                }
            }, { passive: true });

            item.addEventListener('touchend', (e) => {
                touchEndX = e.changedTouches[0].screenX;
                const diffX = touchEndX - touchStartX;
                
                // Reset transform
                item.style.transform = '';
                item.style.opacity = '';

                // If swiped left more than 100px, delete the item
                if (isSwiping && diffX < -100) {
                    const id = parseInt(item.dataset.id);
                    this.deleteTodo(id);
                }
                
                isSwiping = false;
            }, { passive: true });

            // Mouse events for desktop
            item.addEventListener('mousedown', (e) => {
                // Don't interfere with checkbox or delete button clicks
                if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') {
                    return;
                }
                
                this.swipeState.activeItem = item;
                this.swipeState.mouseStartX = e.clientX;
                this.swipeState.mouseStartY = e.clientY;
                this.swipeState.isSwiping = false;
                this.swipeState.isDragOperation = false;
                
                // Store mousedown target to prevent drag-and-drop conflicts
                item.dataset.swipeStart = 'true';
            });
        });
    }

    reorderTodos(fromIndex, toIndex) {
        const [removed] = this.todos.splice(fromIndex, 1);
        this.todos.splice(toIndex, 0, removed);
        this.saveTodos();
        this.renderTodos();
    }

    formatDueDate(dateString) {
        const date = new Date(dateString + 'T00:00:00'); // Add time to avoid timezone issues
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }

    getDueDateClass(dateString) {
        const date = new Date(dateString);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const dueDate = new Date(date);
        dueDate.setHours(0, 0, 0, 0);
        
        const diffTime = dueDate - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays < 0) {
            return 'overdue';
        } else if (diffDays === 0) {
            return 'due-today';
        }
        return '';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    saveTodos() {
        localStorage.setItem('todos', JSON.stringify(this.todos));
    }

    loadTodos() {
        const saved = localStorage.getItem('todos');
        if (saved) {
            this.todos = JSON.parse(saved);
        }
    }
}

// Calendar application
class CalendarApp {
    constructor() {
        this.schedule = [];
        this.currentDate = new Date();
        this.todoApp = null; // Will be set after TodoApp is initialized
        this.editingId = null;
        this.currentPopupItem = null;
        
        this.init();
    }

    setTodoApp(todoApp) {
        this.todoApp = todoApp;
    }

    init() {
        // Load schedule from localStorage
        this.loadSchedule();
        
        // Setup event listeners
        document.getElementById('addScheduleBtn').addEventListener('click', () => this.openModal());
        
        document.getElementById('classNameInput').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addClass();
            }
        });
        
        // Render calendar
        this.renderCalendar();
    }

    openModal() {
        const modal = document.getElementById('scheduleModal');
        modal.classList.add('show');
        document.getElementById('classNameInput').focus();
    }

    closeModal() {
        const modal = document.getElementById('scheduleModal');
        modal.classList.remove('show');
        // Reset form
        document.getElementById('classNameInput').value = '';
        document.querySelectorAll('.day-checkbox').forEach(cb => cb.checked = false);
        document.getElementById('startTimeInput').value = '';
        document.getElementById('endTimeInput').value = '';
        document.getElementById('roomInput').value = '';
        document.getElementById('classColorInput').value = '#7b1fa2';
        
        const modalHeader = document.querySelector('.modal-header h2');
        if (modalHeader) {
            modalHeader.textContent = 'Add Schedule';
        }
        
        this.editingId = null;
    }

    getSelectedDays() {
        const checkboxes = document.querySelectorAll('.day-checkbox:checked');
        return Array.from(checkboxes).map(cb => cb.value);
    }

    addClass() {
        const classNameInput = document.getElementById('classNameInput');
        const startTimeInput = document.getElementById('startTimeInput');
        const endTimeInput = document.getElementById('endTimeInput');
        const roomInput = document.getElementById('roomInput');
        const classColorInput = document.getElementById('classColorInput');
        
        const className = classNameInput.value.trim();
        const selectedDays = this.getSelectedDays();
        const startTime = startTimeInput.value;
        const endTime = endTimeInput.value;
        const room = roomInput.value.trim();
        const color = classColorInput.value || '#7b1fa2';

        if (className === '' || selectedDays.length === 0 || startTime === '' || endTime === '') {
            alert('Please enter class name, select at least one day, start time, and end time!');
            return;
        }

        if (startTime >= endTime) {
            alert('End time must be after start time!');
            return;
        }

        if (this.editingId !== null) {
            // Update existing class - find all related entries (same class group)
            const originalClass = this.schedule.find(c => c.id === this.editingId);
            if (!originalClass) {
                this.editingId = null;
                return;
            }
            
            // Find all entries that belong to the same class group
            // (same name, time, room, color - these are the same class on different days)
            const relatedClasses = this.schedule.filter(c => 
                c.className === originalClass.className &&
                c.startTime === originalClass.startTime &&
                c.endTime === originalClass.endTime &&
                c.room === originalClass.room &&
                c.color === originalClass.color
            );
            
            const existingDays = relatedClasses.map(c => c.day);
            const daysToAdd = selectedDays.filter(day => !existingDays.includes(day));
            const daysToRemove = existingDays.filter(day => !selectedDays.includes(day));
            const daysToKeep = selectedDays.filter(day => existingDays.includes(day));
            
            // Update existing entries for days that are kept
            relatedClasses.forEach(classItem => {
                if (daysToKeep.includes(classItem.day)) {
                    classItem.className = className;
                    classItem.startTime = startTime;
                    classItem.endTime = endTime;
                    classItem.room = room || null;
                    classItem.color = color;
                }
            });
            
            // Remove entries for days that are no longer selected
            this.schedule = this.schedule.filter(c => 
                !(daysToRemove.includes(c.day) && 
                  c.className === originalClass.className &&
                  c.startTime === originalClass.startTime &&
                  c.endTime === originalClass.endTime &&
                  c.room === originalClass.room &&
                  c.color === originalClass.color)
            );
            
            // Add new entries for newly selected days
            daysToAdd.forEach((day, index) => {
                const classItem = {
                    id: Date.now() + index,
                    className: className,
                    day: day,
                    startTime: startTime,
                    endTime: endTime,
                    room: room || null,
                    color: color
                };
                this.schedule.push(classItem);
            });
            
            this.editingId = null;
        } else {
            // Add new class - create one entry for each selected day
            selectedDays.forEach((day, index) => {
                const classItem = {
                    id: Date.now() + index, // Unique ID for each day
                    className: className,
                    day: day,
                    startTime: startTime,
                    endTime: endTime,
                    room: room || null,
                    color: color
                };
                this.schedule.push(classItem);
            });
        }

        // Reset form
        classNameInput.value = '';
        document.querySelectorAll('.day-checkbox').forEach(cb => cb.checked = false);
        startTimeInput.value = '';
        endTimeInput.value = '';
        roomInput.value = '';
        classColorInput.value = '#7b1fa2';
        
        this.saveSchedule();
        this.renderCalendar();
        this.closeModal();
    }

    deleteClass(id) {
        this.schedule = this.schedule.filter(classItem => classItem.id !== id);
        this.saveSchedule();
        this.renderCalendar();
    }

    editClass(id) {
        const classItem = this.schedule.find(c => c.id === id);
        if (!classItem) return;

        document.getElementById('classNameInput').value = classItem.className;
        document.getElementById('daySelect').value = classItem.day || '';
        document.getElementById('startTimeInput').value = classItem.startTime || classItem.time || '';
        document.getElementById('endTimeInput').value = classItem.endTime || '';
        document.getElementById('roomInput').value = classItem.room || '';
        document.getElementById('addClassBtn').textContent = 'Update Class';
        
        this.editingId = id;
        document.getElementById('classNameInput').focus();
    }

    formatTime(timeString) {
        if (!timeString) return '';
        // Convert 24-hour time to 12-hour format
        const [hours, minutes] = timeString.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    }

    getDayOrder(day) {
        const order = { 'Monday': 0, 'Tuesday': 1, 'Wednesday': 2, 'Thursday': 3, 'Friday': 4, 'Saturday': 5, 'Sunday': 6 };
        return order[day] !== undefined ? order[day] : 7;
    }

    prevMonth() {
        this.currentDate.setMonth(this.currentDate.getMonth() - 1);
        this.renderCalendar();
    }

    nextMonth() {
        this.currentDate.setMonth(this.currentDate.getMonth() + 1);
        this.renderCalendar();
    }

    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    isSameDate(date1, date2) {
        return date1.getFullYear() === date2.getFullYear() &&
               date1.getMonth() === date2.getMonth() &&
               date1.getDate() === date2.getDate();
    }

    renderCalendar() {
        const scheduleList = document.getElementById('scheduleList');
        const year = this.currentDate.getFullYear();
        const month = this.currentDate.getMonth();
        
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();
        
        // Adjust to start week on Monday
        const adjustedStartingDay = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;
        
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                          'July', 'August', 'September', 'October', 'November', 'December'];
        const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        
        const today = new Date();
        
        // Get todos with due dates
        const todosWithDueDates = this.todoApp ? 
            this.todoApp.todos.filter(todo => todo.dueDate) : [];
        
        // Get classes (for weekly recurring classes - show on current month's matching days)
        const classesByDayOfWeek = {};
        this.schedule.forEach(classItem => {
            const dayName = classItem.day;
            if (!classesByDayOfWeek[dayName]) {
                classesByDayOfWeek[dayName] = [];
            }
            classesByDayOfWeek[dayName].push(classItem);
        });
        
        // Sort classes by start time within each day
        Object.keys(classesByDayOfWeek).forEach(dayName => {
            classesByDayOfWeek[dayName].sort((a, b) => {
                const startA = a.startTime || a.time || '';
                const startB = b.startTime || b.time || '';
                return startA.localeCompare(startB);
            });
        });
        
        let calendarHTML = `
            <div class="month-calendar">
                <div class="calendar-header">
                    <button class="calendar-nav-btn" onclick="calendarApp.prevMonth()">← Prev</button>
                    <div class="calendar-month-year">${monthNames[month]} ${year}</div>
                    <button class="calendar-nav-btn" onclick="calendarApp.nextMonth()">Next →</button>
                </div>
                <div class="calendar-weekdays">
                    ${weekdays.map(day => `<div class="calendar-weekday">${day}</div>`).join('')}
                </div>
                <div class="calendar-days">
        `;
        
        // Empty cells for days before the first day of the month
        for (let i = 0; i < adjustedStartingDay; i++) {
            const prevDate = new Date(year, month, 0 - (adjustedStartingDay - 1 - i));
            calendarHTML += `<div class="calendar-day other-month">
                <div class="calendar-day-number">${prevDate.getDate()}</div>
            </div>`;
        }
        
        // Days of the current month
        for (let day = 1; day <= daysInMonth; day++) {
            const currentDate = new Date(year, month, day);
            const dateString = this.formatDate(currentDate);
            const isToday = this.isSameDate(currentDate, today);
            
            // Get todos for this date
            const dayTodos = todosWithDueDates.filter(todo => todo.dueDate === dateString);
            
            // Get classes for this day of week
            const dayOfWeek = weekdays[currentDate.getDay() === 0 ? 6 : currentDate.getDay() - 1];
            const dayClasses = this.getClassesForDate(currentDate, classesByDayOfWeek);
            
            calendarHTML += `
                <div class="calendar-day ${isToday ? 'today' : ''} ${day === today.getDate() && month === today.getMonth() && year === today.getFullYear() ? 'today' : ''}">
                    <div class="calendar-day-number">${day}</div>
                    <div class="calendar-day-events">
                        ${dayTodos.map(todo => `
                            <div class="calendar-event todo" 
                                 onclick="calendarApp.editTodoFromCalendar(${todo.id})" 
                                 title="${this.escapeHtml(todo.text)} - Click to edit/delete">
                                ${this.escapeHtml(todo.text)}
                            </div>
                        `).join('')}
                        ${dayClasses.map(classItem => {
                            const startTime = this.formatTime(classItem.startTime || classItem.time || '');
                            const endTime = this.formatTime(classItem.endTime || '');
                            const timeRange = endTime ? `${startTime}-${endTime}` : startTime;
                            const color = classItem.color || '#7b1fa2';
                            // Convert hex to rgba for lighter background
                            const rgb = this.hexToRgb(color);
                            const bgColor = rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.2)` : '#f3e5f5';
                            return `
                                <div class="calendar-event class" 
                                     style="background: ${bgColor}; color: ${color}; border-left: 2px solid ${color};"
                                     onclick="calendarApp.editClassFromCalendar(${classItem.id})" 
                                     title="${this.escapeHtml(classItem.className)} ${timeRange} - Click to edit/delete">
                                    <div class="calendar-event-name">${this.escapeHtml(classItem.className)}</div>
                                    <div class="calendar-event-time">${timeRange}</div>
                                    ${classItem.room ? `<div class="calendar-event-room">Room: ${this.escapeHtml(classItem.room)}</div>` : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }
        
        // Empty cells for remaining days to complete the grid
        const remainingDays = 7 - ((adjustedStartingDay + daysInMonth) % 7);
        if (remainingDays < 7) {
            for (let i = 1; i <= remainingDays; i++) {
                calendarHTML += `<div class="calendar-day other-month">
                    <div class="calendar-day-number">${i}</div>
                </div>`;
            }
        }
        
        calendarHTML += `
                </div>
            </div>
        `;
        
        scheduleList.innerHTML = calendarHTML;
    }

    getClassesForDate(date, classesByDayOfWeek) {
        const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const dayIndex = date.getDay() === 0 ? 6 : date.getDay() - 1;
        const dayName = weekdays[dayIndex];
        const classes = classesByDayOfWeek[dayName] || [];
        // Sort by start time to ensure chronological order
        return classes.sort((a, b) => {
            const startA = a.startTime || a.time || '';
            const startB = b.startTime || b.time || '';
            return startA.localeCompare(startB);
        });
    }

    formatTime(timeString) {
        if (!timeString) return '';
        const [hours, minutes] = timeString.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${minutes} ${ampm}`;
    }

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    saveSchedule() {
        localStorage.setItem('schedule', JSON.stringify(this.schedule));
    }

    loadSchedule() {
        const saved = localStorage.getItem('schedule');
        if (saved) {
            this.schedule = JSON.parse(saved);
        }
    }

    // Method to refresh calendar when todos change
    refreshCalendar() {
        this.renderCalendar();
    }

    editTodoFromCalendar(todoId) {
        if (!this.todoApp) return;
        
        const todo = this.todoApp.todos.find(t => t.id === todoId);
        if (!todo) return;

        this.currentPopupItem = { type: 'todo', id: todoId, data: todo };
        this.showItemPopup(todo);
    }

    editClassFromCalendar(classId) {
        const classItem = this.schedule.find(c => c.id === classId);
        if (!classItem) return;

        this.currentPopupItem = { type: 'class', id: classId, data: classItem };
        this.showItemPopup(classItem, true);
    }

    showItemPopup(item, isClass = false) {
        const popup = document.getElementById('itemPopup');
        const popupTitle = document.getElementById('popupTitle');
        const popupItemInfo = document.getElementById('popupItemInfo');
        
        if (isClass) {
            popupTitle.textContent = 'Class Details';
            const startTime = this.formatTime(item.startTime || item.time || '');
            const endTime = this.formatTime(item.endTime || '');
            const timeRange = endTime ? `${startTime} - ${endTime}` : startTime;
            
            popupItemInfo.innerHTML = `
                <div style="margin-bottom: 10px;"><strong>Class:</strong> ${this.escapeHtml(item.className)}</div>
                <div style="margin-bottom: 10px;"><strong>Day:</strong> ${this.escapeHtml(item.day || '')}</div>
                <div style="margin-bottom: 10px;"><strong>Time:</strong> ${timeRange}</div>
                ${item.room ? `<div><strong>Room:</strong> ${this.escapeHtml(item.room)}</div>` : ''}
            `;
        } else {
            popupTitle.textContent = 'Todo Details';
            const dueDate = item.dueDate ? new Date(item.dueDate + 'T00:00:00').toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            }) : 'No due date';
            
            popupItemInfo.innerHTML = `
                <div style="margin-bottom: 10px;"><strong>Task:</strong> ${this.escapeHtml(item.text)}</div>
                <div style="margin-bottom: 10px;"><strong>Due Date:</strong> ${dueDate}</div>
                <div><strong>Status:</strong> ${item.completed ? 'Completed' : 'Pending'}</div>
            `;
        }
        
        popup.classList.add('show');
    }

    closeItemPopup() {
        const popup = document.getElementById('itemPopup');
        popup.classList.remove('show');
        this.currentPopupItem = null;
    }

    editFromPopup() {
        if (!this.currentPopupItem) return;
        
        if (this.currentPopupItem.type === 'todo') {
            // For todos, highlight in the list
            const todoId = this.currentPopupItem.id;
            const todoItems = document.querySelectorAll('.todo-item');
            const todoElement = Array.from(todoItems).find(item => {
                const checkbox = item.querySelector('.todo-checkbox');
                const onchangeAttr = checkbox ? checkbox.getAttribute('onchange') : '';
                return onchangeAttr && onchangeAttr.includes(todoId.toString());
            });
            
            if (todoElement) {
                todoElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                todoElement.style.border = '2px solid #333';
                setTimeout(() => {
                    todoElement.style.border = '';
                }, 2000);
            }
            this.closeItemPopup();
        } else {
            // For classes, open edit modal
            const classItem = this.currentPopupItem.data;
            
            // Find all related entries (same class group)
            const relatedClasses = this.schedule.filter(c => 
                c.className === classItem.className &&
                c.startTime === (classItem.startTime || classItem.time) &&
                c.endTime === classItem.endTime &&
                c.room === classItem.room &&
                c.color === classItem.color
            );
            
            // Get all days for this class group
            const allDays = relatedClasses.map(c => c.day);
            
            document.getElementById('classNameInput').value = classItem.className;
            // Check all day checkboxes that belong to this class group
            document.querySelectorAll('.day-checkbox').forEach(cb => {
                cb.checked = allDays.includes(cb.value);
            });
            document.getElementById('startTimeInput').value = classItem.startTime || classItem.time || '';
            document.getElementById('endTimeInput').value = classItem.endTime || '';
            document.getElementById('roomInput').value = classItem.room || '';
            document.getElementById('classColorInput').value = classItem.color || '#7b1fa2';
            
            const modalHeader = document.querySelector('.modal-header h2');
            if (modalHeader) {
                modalHeader.textContent = 'Edit Schedule';
            }
            
            this.editingId = this.currentPopupItem.id;
            this.closeItemPopup();
            this.openModal();
        }
    }

    deleteFromPopup() {
        if (!this.currentPopupItem) return;
        
        if (confirm(`Are you sure you want to delete this item?`)) {
            if (this.currentPopupItem.type === 'todo') {
                this.todoApp.deleteTodo(this.currentPopupItem.id);
                this.renderCalendar();
            } else {
                this.deleteClass(this.currentPopupItem.id);
            }
            this.closeItemPopup();
        }
    }
}

// Initialize the apps
const todoApp = new TodoApp();
const calendarApp = new CalendarApp();
calendarApp.setTodoApp(todoApp);

// Override renderTodos to refresh calendar when todos change
const originalRenderTodos = todoApp.renderTodos.bind(todoApp);
todoApp.renderTodos = function() {
    originalRenderTodos();
    if (calendarApp) {
        calendarApp.refreshCalendar();
    }
};

