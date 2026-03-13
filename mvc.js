const API = (() => {
  const baseURL = "https://dummyjson.com/todos";

  function getPosts() {
    return fetch(baseURL)
      .then((response) => response.json())
      .then((data) => data.todos)
      .catch((error) => {
        console.error("Error fetching posts:", error);
        return [];
      });
  }

  function addPost(todoName) {
    return fetch(`${baseURL}/add`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        todo: todoName,
        completed: false,
        userId: 1,
      }),
    })
      .then((response) => response.json())
      .catch((error) => {
        console.error("Error adding post:", error);
        return null;
      });
  }

  function deletePost(id) {
    return fetch(`${baseURL}/${id}`, {
      method: "DELETE",
    })
      .then((response) => response.json())
      .catch((error) => {
        console.error("Error deleting post:", error);
        return null;
      });
  }
function updatePost(todoObject) {
  let updatedData = {};

  if (todoObject.todo !== undefined) {
    updatedData.todo = todoObject.todo;
  }

  if (todoObject.completed !== undefined) {
    updatedData.completed = todoObject.completed;
  }

  return fetch(`${baseURL}/${todoObject.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(updatedData),
  })
    .then((response) => response.json())
    .catch((error) => {
      console.error("Error updating post:", error);
      return null;
    });
}


  return {
    getPosts,
    addPost,
    deletePost,
    updatePost,
  };
})();

const View = (() => {
  function createTodoButtons(todo) {
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "\u270E";
    editBtn.className = "todo-action";
    editBtn.dataset.action = "edit";
    editBtn.dataset.id = todo.id;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
   deleteBtn.textContent = "✖";


    deleteBtn.className = "todo-action todo-delete";
    deleteBtn.dataset.action = "delete";
    deleteBtn.dataset.id = todo.id;

    const moveBtn = document.createElement("button");
    moveBtn.type = "button";
    moveBtn.textContent = todo.completed ? "←" : "→";
    moveBtn.className = "todo-action todo-move";
    moveBtn.dataset.action = "toggle";
    moveBtn.dataset.id = todo.id;

    return { editBtn, deleteBtn, moveBtn };
  }

  function createTodoElement(todo, editingId) {
    const todoItem = document.createElement("div");
    todoItem.className = "todo-card";

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const { editBtn, deleteBtn, moveBtn } = createTodoButtons(todo);
    let title = document.createElement("p");
    title.className = "todo-text";
    title.textContent = todo.todo;

    if (editingId === todo.id) {
      title = document.createElement("input");
      title.type = "text";
      title.value = todo.todo;
      title.className = "todo-edit-input";
      title.dataset.editId = todo.id;

      editBtn.textContent = "\u2713";
      editBtn.dataset.action = "save";
    }

    if (todo.completed) {
      actions.append(editBtn, deleteBtn);
      todoItem.append(moveBtn, title, actions);
      return todoItem;
    }

    actions.append(editBtn, deleteBtn, moveBtn);
    todoItem.append(title, actions);
    return todoItem;
  }

  function render(pendingTodos, completedTodos, editingId) {
    const pendingContainer = document.getElementById("pending-list");
    const completedContainer = document.getElementById("completed-list");

    pendingContainer.replaceChildren();
    completedContainer.replaceChildren();

    const pendingElements = pendingTodos.map((todo) => createTodoElement(todo, editingId));
    const completedElements = completedTodos.map((todo) => createTodoElement(todo, editingId));

    pendingContainer.append(...pendingElements);
    completedContainer.append(...completedElements);

    if (editingId !== null) {
      const activeInput = document.querySelector(`[data-edit-id="${editingId}"]`);
      if (activeInput) {
        activeInput.focus();
        activeInput.select();
      }
    }
  }

  return { render };
})();

const Model = ((api) => {
  class State {
    #todos = [];
    #onChange = () => {};

    get todos() {
      return this.#todos;
    }

    set todos(newTodos) {
      this.#todos = newTodos;
      this.#onChange();
    }

    get pendingTodos() {
      return this.#todos.filter((todo) => !todo.completed);
    }

    get completedTodos() {
      return this.#todos.filter((todo) => todo.completed);
    }

    addTodo(newTodo) {
      this.#todos = [newTodo, ...this.#todos];
      this.#onChange();
    }

    deleteTodo(id) {
      this.#todos = this.#todos.filter((todo) => todo.id !== id);
      this.#onChange();
    }

    updateTodo(updatedTodo) {
      this.#todos = this.#todos.map((todo) =>
        todo.id === updatedTodo.id ? updatedTodo : todo
      );
      this.#onChange();
    }

    subscribe(cb) {
      this.#onChange = cb;
    }
  }

  return { State };
})(API);

const Controller = ((api, model, view) => {
  const state = new model.State();
  const storageKey = "todo-mvc-items";
  let editingId = null;

  function saveTodos() {
    localStorage.setItem(storageKey, JSON.stringify(state.todos));
  }

  function loadSavedTodos() {
    const savedTodos = localStorage.getItem(storageKey);

    if (!savedTodos) {
      return null;
    }

    try {
      return JSON.parse(savedTodos);
    } catch (error) {
      console.error("Error reading saved todos:", error);
      return null;
    }
  }

  function init() {
    state.subscribe(() => {
      view.render(state.pendingTodos, state.completedTodos, editingId);
      saveTodos();
    });

    const storedTodos = loadSavedTodos();

    if (storedTodos && storedTodos.length) {
      state.todos = storedTodos;
      return;
    }

    api.getPosts().then((todos) => {
      state.todos = todos;
    });
  }

  function addTodo(todoText) {
    api.addPost(todoText).then((newTodo) => {
      if (!newTodo) return;
      state.addTodo(newTodo);
    });
  }

  function editTodo(id) {
    editingId = id;
    view.render(state.pendingTodos, state.completedTodos, editingId);
  }

  function saveEditedTodo(id) {
    const todo = state.todos.find((item) => item.id === id);
    const editInput = document.querySelector(`[data-edit-id="${id}"]`);

    if (!todo || !editInput) return;

    const updatedText = editInput.value.trim();
    if (!updatedText) return;

    const updatedTodo = { id, todo: updatedText };

    api.updatePost(updatedTodo).then((response) => {
      if (!response) return;

      editingId = null;
      state.updateTodo({ ...todo, todo: updatedText });
    });
  }

  function deleteTodo(id) {
    api.deletePost(id).then((response) => {
      if (!response) return;
      state.deleteTodo(id);
    });
  }

  function toggleTodo(id) {
    const todo = state.todos.find((item) => item.id === id);
    if (!todo) return;

    const updatedTodo = {
      ...todo,
      completed: !todo.completed,
    };

    api.updatePost(updatedTodo).then((response) => {
      if (!response) return;
      state.updateTodo(updatedTodo);
    });
  }

  function bindEvents() {
    const form = document.querySelector(".todo-form");
    const input = document.querySelector(".todo-input");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const todoText = input.value.trim();

      if (!todoText) return;

      addTodo(todoText);
      input.value = "";
    });

    document.body.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;

      const id = Number(button.dataset.id);
      const action = button.dataset.action;

      if (action === "edit") editTodo(id);
      if (action === "save") saveEditedTodo(id);
      if (action === "delete") deleteTodo(id);
      if (action === "toggle") toggleTodo(id);
    });

    document.body.addEventListener("keydown", (event) => {
      const editInput = event.target.closest(".todo-edit-input");
      if (!editInput) return;

      const id = Number(editInput.dataset.editId);

      if (event.key === "Enter") {
        saveEditedTodo(id);
      }

      if (event.key === "Escape") {
        editingId = null;
        view.render(state.pendingTodos, state.completedTodos, editingId);
      }
    });
  }

  init();
  bindEvents();
})(API, Model, View);
