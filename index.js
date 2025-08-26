// State management
const STORAGE_KEYS = {
  LISTS: 'task.lists',
  SELECTED_LIST_ID: 'task.selectedListId'
};

let state = {
  lists: JSON.parse(localStorage.getItem(STORAGE_KEYS.LISTS)) || [],
  selectedListId: localStorage.getItem(STORAGE_KEYS.SELECTED_LIST_ID),
  editingTaskId: null,
  currentHistory: [],
  historyIndex: 0
};

// Utility functions
function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function formatDate(dateString) {
  if (!dateString) return 'No date';
  const date = new Date(dateString);
  return date.toLocaleDateString();
}

function saveState() {
  localStorage.setItem(STORAGE_KEYS.LISTS, JSON.stringify(state.lists));
  if (state.selectedListId) {
    localStorage.setItem(STORAGE_KEYS.SELECTED_LIST_ID, state.selectedListId);
  }
}

// Data model functions
function createList(name) {
  return {
    id: uuidv4(),
    name: name.trim(),
    tasks: []
  };
}

function createTask(title, description, dueDate, category) {
  return {
    id: uuidv4(),
    title: title.trim(),
    description: description.trim(),
    dueDate,
    category: category.trim(),
    status: 'incomplete',
    complete: false,
    history: [{
      title: title.trim(),
      description: description.trim(),
      dueDate,
      category: category.trim(),
      status: 'incomplete',
      timestamp: new Date().toISOString()
    }]
  };
}

// UI rendering functions
function renderLists() {
  const listsContainer = document.getElementById('lists-container');
  listsContainer.innerHTML = '';
  
  state.lists.forEach(list => {
    const listElement = document.createElement('li');
    listElement.dataset.listId = list.id;
    listElement.textContent = list.name;
    
    if (list.id === state.selectedListId) {
      listElement.classList.add('active');
    }
    
    listElement.addEventListener('click', () => {
      state.selectedListId = list.id;
      saveState();
      renderUI();
    });
    
    listsContainer.appendChild(listElement);
  });
}

function renderSelectedList() {
  const listDisplayContainer = document.getElementById('list-display-container');
  
  if (!state.selectedListId) {
    listDisplayContainer.style.display = 'none';
    return;
  }
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  if (!selectedList) {
    state.selectedListId = null;
    saveState();
    renderUI();
    return;
  }
  
  listDisplayContainer.style.display = '';
  document.getElementById('list-title').textContent = selectedList.name;
}

function renderTasks() {
  if (!state.selectedListId) return;
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const tasksContainer = document.getElementById('tasks-container');
  tasksContainer.innerHTML = '';
  
  // Filter tasks
  const filterText = document.getElementById('filter-text').value.toLowerCase();
  const filterStatus = document.getElementById('filter-status').value;
  const filterCategory = document.getElementById('filter-category').value;
  
  const filteredTasks = selectedList.tasks.filter(task => {
    const matchesText = task.title.toLowerCase().includes(filterText) || 
                       task.description.toLowerCase().includes(filterText);
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'complete' && task.complete) || 
                         (filterStatus === 'incomplete' && !task.complete);
    const matchesCategory = filterCategory === 'all' || 
                          (task.category && task.category.toLowerCase() === filterCategory.toLowerCase());
    return matchesText && matchesStatus && matchesCategory;
  });
  
  // Sort tasks
  const sortSelect = document.getElementById('sort-select').value;
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortSelect === 'dueDate') {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    }
    if (sortSelect === 'title') return a.title.localeCompare(b.title);
    return 0;
  });
  
  // Render tasks
  const taskTemplate = document.getElementById('task-template');
  sortedTasks.forEach(task => {
    const taskElement = document.importNode(taskTemplate.content, true);
    const todoItem = taskElement.querySelector('.todo-item');
    todoItem.dataset.id = task.id;
    
    const checkbox = taskElement.querySelector('input[type="checkbox"]');
    checkbox.checked = task.complete;
    checkbox.id = task.id;
    
    const titleElement = taskElement.querySelector('.todo-title');
    titleElement.textContent = task.title;
    
    const descElement = taskElement.querySelector('.todo-description');
    descElement.textContent = task.description;
    
    const dateElement = taskElement.querySelector('.todo-date');
    dateElement.textContent = formatDate(task.dueDate);
    
    const categoryElement = taskElement.querySelector('.todo-category');
    categoryElement.textContent = task.category || 'No category';
    
    if (task.complete) {
      todoItem.classList.add('completed');
      titleElement.style.textDecoration = 'line-through';
    }
    
    const editBtn = taskElement.querySelector('.edit-btn');
    editBtn.addEventListener('click', () => handleEditTask(task.id));
    
    const historyBtn = taskElement.querySelector('.history-btn');
    historyBtn.addEventListener('click', () => handleShowHistory(task.id));
    
    const deleteBtn = taskElement.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', () => handleDeleteTask(task.id));
    
    tasksContainer.appendChild(taskElement);
  });
}

function renderTaskCount() {
  if (!state.selectedListId) return;
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const incompleteTasks = selectedList.tasks.filter(task => !task.complete).length;
  const totalTasks = selectedList.tasks.length;
  
  document.getElementById('list-count').textContent = `${incompleteTasks} of ${totalTasks} tasks remaining`;
}

function updateCategoryFilter() {
  if (!state.selectedListId) return;
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const filterCategory = document.getElementById('filter-category');
  filterCategory.innerHTML = '<option value="all">All Categories</option>';
  
  const categories = new Set();
  selectedList.tasks.forEach(task => {
    if (task.category && task.category.trim() !== '') {
      categories.add(task.category);
    }
  });
  
  categories.forEach(category => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    filterCategory.appendChild(option);
  });
}

function renderHistory() {
  const historyList = document.getElementById('history-list');
  historyList.innerHTML = state.currentHistory.map((historyState, index) => {
    return `
      <div class="history-item ${index === state.historyIndex ? 'active' : ''}">
        <p><strong>${new Date(historyState.timestamp).toLocaleString()}</strong></p>
        <p>Title: ${historyState.title}</p>
        <p>Status: ${historyState.status}</p>
        ${historyState.description ? `<p>Description: ${historyState.description}</p>` : ''}
        ${historyState.dueDate ? `<p>Due: ${formatDate(historyState.dueDate)}</p>` : ''}
        ${historyState.category ? `<p>Category: ${historyState.category}</p>` : ''}
      </div>
    `;
  }).join('');
}

function renderUI() {
  renderLists();
  renderSelectedList();
  renderTasks();
  renderTaskCount();
  updateCategoryFilter();
}

// Event handlers
function handleTaskToggle(e) {
  if (e.target.type === 'checkbox') {
    const selectedList = state.lists.find(list => list.id === state.selectedListId);
    const selectedTask = selectedList.tasks.find(task => task.id === e.target.id);
    
    selectedTask.complete = e.target.checked;
    selectedTask.status = e.target.checked ? 'complete' : 'incomplete';
    
    selectedTask.history.push({
      title: selectedTask.title,
      description: selectedTask.description,
      dueDate: selectedTask.dueDate,
      category: selectedTask.category,
      status: selectedTask.status,
      timestamp: new Date().toISOString()
    });
    
    if (selectedTask.complete) {
      document.getElementById('complete-sound').play();
      e.target.closest('.todo-item').classList.add('complete-animation');
      setTimeout(() => {
        e.target.closest('.todo-item').classList.remove('complete-animation');
      }, 500);
    }
    
    saveState();
    renderUI();
  }
}

function handleNewListSubmit(e) {
  e.preventDefault();
  const listName = document.getElementById('new-list-input').value.trim();
  if (!listName) return;
  
  const list = createList(listName);
  state.lists.push(list);
  state.selectedListId = list.id;
  
  document.getElementById('new-list-input').value = '';
  saveState();
  renderUI();
}

function handleNewTaskSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('new-task-title').value.trim();
  if (!title) return;
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  if (!selectedList) return;
  
  selectedList.tasks.push(createTask(
    title,
    document.getElementById('new-task-description').value,
    document.getElementById('new-task-due-date').value,
    document.getElementById('new-task-category').value
  ));
  
  document.getElementById('new-task-title').value = '';
  document.getElementById('new-task-description').value = '';
  document.getElementById('new-task-due-date').value = '';
  document.getElementById('new-task-category').value = '';
  
  saveState();
  renderUI();
}

function handleClearCompleteTasks() {
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  selectedList.tasks = selectedList.tasks.filter(task => !task.complete);
  saveState();
  renderUI();
}

function handleDeleteList() {
  if (!state.selectedListId) return;
  if (!confirm('Are you sure you want to delete this list and all its tasks?')) return;
  
  state.lists = state.lists.filter(list => list.id !== state.selectedListId);
  state.selectedListId = state.lists.length > 0 ? state.lists[0].id : null;
  
  saveState();
  renderUI();
}

function handleEditTask(taskId) {
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const task = selectedList.tasks.find(t => t.id === taskId);
  
  state.editingTaskId = taskId;
  state.currentHistory = [...task.history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  state.historyIndex = 0;
  
  renderHistory();
  updateModalFields(task);
  document.getElementById('history-section').style.display = 'block';
  document.getElementById('modal').style.display = 'flex';
}

function updateModalFields(task) {
  document.getElementById('edit-task-title').value = task.title;
  document.getElementById('edit-task-description').value = task.description;
  document.getElementById('edit-task-due-date').value = task.dueDate || '';
  document.getElementById('edit-task-category').value = task.category || '';
  document.getElementById('edit-task-status').value = task.status;
}

function handleSaveEdit(e) {
  e.preventDefault();
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const taskIndex = selectedList.tasks.findIndex(task => task.id === state.editingTaskId);
  const oldTask = selectedList.tasks[taskIndex];
  
  const newTask = {
    ...oldTask,
    title: document.getElementById('edit-task-title').value.trim(),
    description: document.getElementById('edit-task-description').value.trim(),
    dueDate: document.getElementById('edit-task-due-date').value,
    category: document.getElementById('edit-task-category').value.trim(),
    status: document.getElementById('edit-task-status').value,
    complete: document.getElementById('edit-task-status').value === 'complete',
    history: [...oldTask.history, {
      title: oldTask.title,
      description: oldTask.description,
      dueDate: oldTask.dueDate,
      category: oldTask.category,
      status: oldTask.status,
      timestamp: new Date().toISOString()
    }]
  };
  
  if (oldTask.status !== 'complete' && newTask.status === 'complete') {
    document.getElementById('complete-sound').play();
    const taskElement = document.querySelector(`.todo-item[data-id="${state.editingTaskId}"]`);
    if (taskElement) {
      taskElement.classList.add('complete-animation');
      setTimeout(() => {
        taskElement.classList.remove('complete-animation');
      }, 500);
    }
  }
  
  selectedList.tasks[taskIndex] = newTask;
  saveState();
  renderUI();
  closeModal();
}

function handleShowHistory(taskId) {
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  const task = selectedList.tasks.find(t => t.id === taskId);
  
  state.editingTaskId = taskId;
  state.currentHistory = [...task.history].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  state.historyIndex = 0;
  
  renderHistory();
  updateModalFields(task);
  document.getElementById('history-section').style.display = 'block';
  document.getElementById('modal').style.display = 'flex';
}

function handleNavigateHistory(direction) {
  const newIndex = state.historyIndex + direction;
  if (newIndex >= 0 && newIndex < state.currentHistory.length) {
    state.historyIndex = newIndex;
    const historyState = state.currentHistory[state.historyIndex];
    
    document.getElementById('edit-task-title').value = historyState.title;
    document.getElementById('edit-task-description').value = historyState.description;
    document.getElementById('edit-task-due-date').value = historyState.dueDate || '';
    document.getElementById('edit-task-category').value = historyState.category || '';
    document.getElementById('edit-task-status').value = historyState.status;
    
    renderHistory();
  }
}

function handleDeleteTask(taskId) {
  if (!confirm('Are you sure you want to delete this task?')) return;
  
  const selectedList = state.lists.find(list => list.id === state.selectedListId);
  selectedList.tasks = selectedList.tasks.filter(task => task.id !== taskId);
  
  saveState();
  renderUI();
}

function closeModal() {
  document.getElementById('modal').style.display = 'none';
  state.editingTaskId = null;
  state.currentHistory = [];
  state.historyIndex = 0;
}

// Initialize the app
function initEventListeners() {
  document.getElementById('new-list-form').addEventListener('submit', handleNewListSubmit);
  document.getElementById('new-task-form').addEventListener('submit', handleNewTaskSubmit);
  document.getElementById('clear-complete-tasks-button').addEventListener('click', handleClearCompleteTasks);
  document.getElementById('delete-list-button').addEventListener('click', handleDeleteList);
  document.getElementById('close-modal').addEventListener('click', closeModal);
  document.getElementById('save-edit').addEventListener('click', handleSaveEdit);
  document.getElementById('prev-history').addEventListener('click', () => handleNavigateHistory(-1));
  document.getElementById('next-history').addEventListener('click', () => handleNavigateHistory(1));
  document.getElementById('filter-text').addEventListener('input', renderUI);
  document.getElementById('filter-status').addEventListener('change', renderUI);
  document.getElementById('filter-category').addEventListener('change', renderUI);
  document.getElementById('sort-select').addEventListener('change', renderUI);
  document.getElementById('tasks-container').addEventListener('change', handleTaskToggle);
  
  window.addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal')) closeModal();
  });
}

// Initial setup
if (state.lists.length > 0 && !state.selectedListId) {
  state.selectedListId = state.lists[0].id;
  saveState();
}

initEventListeners();
renderUI();