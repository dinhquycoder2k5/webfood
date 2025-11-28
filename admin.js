// admin.js
// Logic cho toàn bộ trang Admin: Orders, Restaurant, Payment, Customer, Delivery, Employee, Financial Stats

document.addEventListener("DOMContentLoaded", () => {
  /* ============ COMMON DOM ============ */
  const sidebarButtons = document.querySelectorAll(".menu-item");
  const sections = document.querySelectorAll(".section");
  const pageTitle = document.getElementById("pageTitle");
  const btnRefreshCurrent = document.getElementById("btnRefreshCurrent");

  // mini stats
  const statTodayOrders = document.querySelector("#statTodayOrders .mini-value");
  const statTodayRevenue = document.querySelector("#statTodayRevenue .mini-value");
  const statPendingOrders = document.querySelector("#statPendingOrders .mini-value");
  const statActiveCustomers = document.querySelector("#statActiveCustomers .mini-value");

  /* ============ NAVIGATION ============ */
  const sectionTitleMap = {
    orders: "Orders",
    restaurant: "Restaurant – Quản lý món ăn",
    payment: "Payment",
    customers: "Customer",
    delivery: "Delivery",
    employees: "Employee",
    stats: "Financial Stats",
  };

  function showSection(sectionKey) {
    // update sidebar
    sidebarButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === sectionKey);
    });

    // update sections
    sections.forEach((sec) => {
      const id = sec.id.replace("section-", "");
      sec.classList.toggle("active", id === sectionKey);
    });

    pageTitle.textContent = sectionTitleMap[sectionKey] || "Admin";

    // auto load data cho section đó
    switch (sectionKey) {
      case "orders":
        loadOrders();
        break;
      case "restaurant":
        loadRestaurants();
        break;
      case "payment":
        loadPayments();
        break;
      case "customers":
        loadCustomers();
        break;
      case "delivery":
        loadDeliveries();
        break;
      case "employees":
        loadEmployees();
        break;
      case "stats":
        loadStats();
        break;
    }
  }

  sidebarButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      showSection(btn.dataset.section);
    });
  });

  btnRefreshCurrent.addEventListener("click", () => {
    const activeBtn = document.querySelector(".menu-item.active");
    if (activeBtn) {
      showSection(activeBtn.dataset.section);
    }
  });

  /* ============ MINI DASH STATS ============ */

  async function loadMiniStats() {
    try {
      // Stats service có thể là /stats/summary
      const data = await apiRequest("/stats/summary", { method: "GET" });

      // Giả sử trả về:
      // { todayOrders, todayRevenue, pendingOrders, activeCustomers }
      statTodayOrders.textContent = data.todayOrders ?? "-";
      statTodayRevenue.textContent = data.todayRevenue != null
        ? data.todayRevenue.toLocaleString("vi-VN") + " ₫"
        : "-";
      statPendingOrders.textContent = data.pendingOrders ?? "-";
      statActiveCustomers.textContent = data.activeCustomers ?? "-";
    } catch (err) {
      console.error("Lỗi load mini stats:", err);
      statTodayOrders.textContent = "-";
      statTodayRevenue.textContent = "-";
      statPendingOrders.textContent = "-";
      statActiveCustomers.textContent = "-";
    }
  }

  /* ============ ORDERS SECTION ============ */
  const ordersTableBody = document.querySelector("#ordersTable tbody");
  const ordersEmpty = document.getElementById("ordersEmpty");
  const orderStatusFilter = document.getElementById("orderStatusFilter");
  const btnReloadOrders = document.getElementById("btnReloadOrders");

  let ordersCache = [];

  function renderOrders() {
    ordersTableBody.innerHTML = "";
    const filter = orderStatusFilter.value;

    const orders = ordersCache.filter((o) =>
      filter ? o.status === filter : true
    );

    if (!orders.length) {
      ordersEmpty.style.display = "block";
      return;
    } else {
      ordersEmpty.style.display = "none";
    }

    orders.forEach((o) => {
      const tr = document.createElement("tr");
      const badgeClass = getOrderBadgeClass(o.status);

      tr.innerHTML = `
        <td>${o.id}</td>
        <td>${o.customerName || "-"}</td>
        <td>${o.restaurantName || "-"}</td>
        <td>${formatMoney(o.totalAmount)}</td>
        <td><span class="badge ${badgeClass}">${o.status}</span></td>
        <td>${o.paymentStatus || "-"}</td>
        <td>${o.createdAt || "-"}</td>
        <td>
          <select data-order-id="${o.id}" class="orderStatusSelect">
            ${renderOrderStatusOptions(o.status)}
          </select>
        </td>
      `;
      ordersTableBody.appendChild(tr);
    });

    // handle change status
    ordersTableBody.querySelectorAll(".orderStatusSelect").forEach((sel) => {
      sel.addEventListener("change", () => {
        const id = sel.getAttribute("data-order-id");
        const newStatus = sel.value;
        updateOrderStatus(id, newStatus);
      });
    });
  }

  function renderOrderStatusOptions(current) {
    const statuses = ["PENDING", "CONFIRMED", "DELIVERING", "COMPLETED", "CANCELLED"];
    return statuses
      .map(
        (s) =>
          `<option value="${s}" ${s === current ? "selected" : ""}>${s}</option>`
      )
      .join("");
  }

  function getOrderBadgeClass(status) {
    if (!status) return "badge info";
    switch (status) {
      case "PENDING":
        return "badge pending";
      case "CONFIRMED":
      case "DELIVERING":
        return "badge info";
      case "COMPLETED":
        return "badge success";
      case "CANCELLED":
        return "badge cancelled";
      default:
        return "badge info";
    }
  }

  async function loadOrders() {
    try {
      const data = await apiRequest("/orders", { method: "GET" });
      ordersCache = Array.isArray(data) ? data : [];
      renderOrders();
    } catch (err) {
      console.error("Lỗi load orders:", err);
      alert("Không tải được Orders.");
    }
  }

  async function updateOrderStatus(orderId, status) {
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await loadOrders();
      await loadMiniStats();
    } catch (err) {
      console.error("Lỗi cập nhật trạng thái order:", err);
      alert("Không cập nhật được trạng thái đơn hàng.");
    }
  }

  btnReloadOrders.addEventListener("click", loadOrders);
  orderStatusFilter.addEventListener("change", renderOrders);

  /* ============ RESTAURANT / DISHES SECTION ============ */
  const restaurantSelect = document.getElementById("restaurantSelect");
  const btnLoadDishes = document.getElementById("btnLoadDishes");
  const btnOpenAddDish = document.getElementById("btnOpenAddDish");
  const dishTableBody = document.querySelector("#dishTable tbody");
  const dishEmpty = document.getElementById("dishEmpty");

  const dishModal = document.getElementById("dishModal");
  const dishModalTitle = document.getElementById("dishModalTitle");
  const dishForm = document.getElementById("dishForm");
  const dishIdInput = document.getElementById("dishId");
  const dishNameInput = document.getElementById("dishName");
  const dishDescriptionInput = document.getElementById("dishDescription");
  const dishPriceInput = document.getElementById("dishPrice");
  const dishImageUrlInput = document.getElementById("dishImageUrl");
  const btnCancelDish = document.getElementById("btnCancelDish");

  let currentRestaurantId = null;
  let dishesCache = [];

  async function loadRestaurants() {
    try {
      const data = await apiRequest("/restaurants", { method: "GET" });
      restaurantSelect.innerHTML =
        '<option value="">-- Chọn nhà hàng --</option>';
      (data || []).forEach((r) => {
        const opt = document.createElement("option");
        opt.value = r.id;
        opt.textContent = `${r.name} (#${r.id})`;
        restaurantSelect.appendChild(opt);
      });
    } catch (err) {
      console.error("Lỗi load restaurants:", err);
      alert("Không tải được danh sách nhà hàng.");
    }
  }

  async function loadDishes() {
    const rid = restaurantSelect.value;
    if (!rid) {
      alert("Vui lòng chọn nhà hàng.");
      return;
    }
    currentRestaurantId = rid;

    try {
      const data = await apiRequest(`/restaurants/${rid}/dishes`, {
        method: "GET",
      });
      dishesCache = Array.isArray(data) ? data : [];
      renderDishes();
    } catch (err) {
      console.error("Lỗi load dishes:", err);
      alert("Không tải được menu.");
    }
  }

  function renderDishes() {
    dishTableBody.innerHTML = "";

    if (!dishesCache.length) {
      dishEmpty.style.display = "block";
      return;
    } else {
      dishEmpty.style.display = "none";
    }

    dishesCache.forEach((d) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${d.id}</td>
        <td>${d.name || ""}</td>
        <td>${d.description || ""}</td>
        <td>${formatMoney(d.price)}</td>
        <td>${
          d.imageUrl
            ? `<img src="${d.imageUrl}" alt="${d.name || ""}"/>`
            : "-"
        }</td>
        <td>
          <button class="btn secondary btn-edit-dish" data-id="${d.id}">Sửa</button>
          <button class="btn primary btn-delete-dish" data-id="${d.id}">Xóa</button>
        </td>
      `;
      dishTableBody.appendChild(tr);
    });

    dishTableBody.querySelectorAll(".btn-edit-dish").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        openDishModalEdit(id);
      });
    });

    dishTableBody.querySelectorAll(".btn-delete-dish").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-id");
        if (confirm("Xóa món này?")) deleteDish(id);
      });
    });
  }

  function openDishModalAdd() {
    dishModalTitle.textContent = "Thêm món mới";
    dishIdInput.value = "";
    dishNameInput.value = "";
    dishDescriptionInput.value = "";
    dishPriceInput.value = "";
    dishImageUrlInput.value = "";
    dishModal.classList.remove("hidden");
  }

  function openDishModalEdit(id) {
    const d = dishesCache.find((x) => String(x.id) === String(id));
    if (!d) return;
    dishModalTitle.textContent = "Sửa món";
    dishIdInput.value = d.id;
    dishNameInput.value = d.name || "";
    dishDescriptionInput.value = d.description || "";
    dishPriceInput.value = d.price || "";
    dishImageUrlInput.value = d.imageUrl || "";
    dishModal.classList.remove("hidden");
  }

  function closeDishModal() {
    dishModal.classList.add("hidden");
  }

  dishForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentRestaurantId) {
      alert("Chưa chọn nhà hàng.");
      return;
    }

    const id = dishIdInput.value;
    const body = {
      name: dishNameInput.value.trim(),
      description: dishDescriptionInput.value.trim(),
      price: Number(dishPriceInput.value),
      imageUrl: dishImageUrlInput.value.trim(),
    };

    if (!body.name || isNaN(body.price)) {
      alert("Tên món và giá bắt buộc.");
      return;
    }

    try {
      if (id) {
        await apiRequest(
          `/restaurants/${currentRestaurantId}/dishes/${id}`,
          {
            method: "PUT",
            body: JSON.stringify(body),
          }
        );
      } else {
        await apiRequest(`/restaurants/${currentRestaurantId}/dishes`, {
          method: "POST",
          body: JSON.stringify(body),
        });
      }

      closeDishModal();
      await loadDishes();
    } catch (err) {
      console.error("Lỗi lưu món:", err);
      alert("Không lưu được món ăn.");
    }
  });

  async function deleteDish(id) {
    try {
      await apiRequest(
        `/restaurants/${currentRestaurantId}/dishes/${id}`,
        { method: "DELETE" }
      );
      dishesCache = dishesCache.filter((d) => String(d.id) !== String(id));
      renderDishes();
    } catch (err) {
      console.error("Lỗi xóa món:", err);
      alert("Không xóa được món.");
    }
  }

  document
    .querySelector("#dishModal .modal-overlay")
    .addEventListener("click", closeDishModal);
  btnCancelDish.addEventListener("click", closeDishModal);
  btnLoadDishes.addEventListener("click", loadDishes);
  btnOpenAddDish.addEventListener("click", () => {
    if (!restaurantSelect.value) {
      alert("Chọn nhà hàng trước.");
      return;
    }
    openDishModalAdd();
  });

  /* ============ PAYMENT SECTION ============ */
  const paymentTableBody = document.querySelector("#paymentTable tbody");
  const paymentEmpty = document.getElementById("paymentEmpty");
  const paymentStatusFilter = document.getElementById("paymentStatusFilter");
  const btnReloadPayments = document.getElementById("btnReloadPayments");

  let paymentsCache = [];

  function renderPayments() {
    paymentTableBody.innerHTML = "";
    const filter = paymentStatusFilter.value;

    const payments = paymentsCache.filter((p) =>
      filter ? p.status === filter : true
    );

    if (!payments.length) {
      paymentEmpty.style.display = "block";
      return;
    } else {
      paymentEmpty.style.display = "none";
    }

    payments.forEach((p) => {
      const badgeClass =
        p.status === "SUCCESS"
          ? "badge success"
          : p.status === "FAILED"
          ? "badge failed"
          : "badge pending";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${p.id}</td>
        <td>${p.orderId || "-"}</td>
        <td>${formatMoney(p.amount)}</td>
        <td>${p.method || "VNPay"}</td>
        <td><span class="badge ${badgeClass}">${p.status}</span></td>
        <td>${p.transactionId || "-"}</td>
        <td>${p.createdAt || "-"}</td>
      `;
      paymentTableBody.appendChild(tr);
    });
  }

  async function loadPayments() {
    try {
      const data = await apiRequest("/payments", { method: "GET" });
      paymentsCache = Array.isArray(data) ? data : [];
      renderPayments();
    } catch (err) {
      console.error("Lỗi load payments:", err);
      alert("Không tải được Payment.");
    }
  }

  paymentStatusFilter.addEventListener("change", renderPayments);
  btnReloadPayments.addEventListener("click", loadPayments);

  /* ============ CUSTOMERS SECTION ============ */
  const customerTableBody = document.querySelector("#customerTable tbody");
  const customerEmpty = document.getElementById("customerEmpty");
  const customerSearch = document.getElementById("customerSearch");
  const btnReloadCustomers = document.getElementById("btnReloadCustomers");

  let customersCache = [];

  function renderCustomers() {
    customerTableBody.innerHTML = "";
    const q = customerSearch.value.trim().toLowerCase();

    const customers = customersCache.filter((c) => {
      if (!q) return true;
      const name = (c.name || "").toLowerCase();
      const email = (c.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });

    if (!customers.length) {
      customerEmpty.style.display = "block";
      return;
    } else {
      customerEmpty.style.display = "none";
    }

    customers.forEach((c) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${c.id}</td>
        <td>${c.name || "-"}</td>
        <td>${c.email || "-"}</td>
        <td>${c.phone || "-"}</td>
        <td>${c.totalOrders ?? "-"}</td>
      `;
      customerTableBody.appendChild(tr);
    });
  }

  async function loadCustomers() {
    try {
      const data = await apiRequest("/customers", { method: "GET" });
      customersCache = Array.isArray(data) ? data : [];
      renderCustomers();
    } catch (err) {
      console.error("Lỗi load customers:", err);
      alert("Không tải được Customers.");
    }
  }

  customerSearch.addEventListener("input", renderCustomers);
  btnReloadCustomers.addEventListener("click", loadCustomers);

  /* ============ DELIVERY SECTION ============ */
  const deliveryTableBody = document.querySelector("#deliveryTable tbody");
  const deliveryEmpty = document.getElementById("deliveryEmpty");
  const deliveryStatusFilter = document.getElementById("deliveryStatusFilter");
  const btnReloadDeliveries = document.getElementById("btnReloadDeliveries");

  let deliveriesCache = [];

  function renderDeliveries() {
    deliveryTableBody.innerHTML = "";
    const filter = deliveryStatusFilter.value;

    const deliveries = deliveriesCache.filter((d) =>
      filter ? d.status === filter : true
    );

    if (!deliveries.length) {
      deliveryEmpty.style.display = "block";
      return;
    } else {
      deliveryEmpty.style.display = "none";
    }

    deliveries.forEach((d) => {
      const badgeClass = d.status === "DELIVERED"
        ? "badge success"
        : d.status === "DELIVERING"
        ? "badge info"
        : "badge pending";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${d.id}</td>
        <td>${d.orderId || "-"}</td>
        <td>${d.address || "-"}</td>
        <td>${d.driverName || "-"}</td>
        <td><span class="badge ${badgeClass}">${d.status}</span></td>
        <td>${d.estimatedTime || "-"}</td>
        <td>
          <select data-delivery-id="${d.id}" class="deliveryStatusSelect">
            ${renderDeliveryStatusOptions(d.status)}
          </select>
        </td>
      `;
      deliveryTableBody.appendChild(tr);
    });

    deliveryTableBody
      .querySelectorAll(".deliveryStatusSelect")
      .forEach((sel) => {
        sel.addEventListener("change", () => {
          const id = sel.getAttribute("data-delivery-id");
          const newStatus = sel.value;
          updateDeliveryStatus(id, newStatus);
        });
      });
  }

  function renderDeliveryStatusOptions(current) {
    const statuses = ["ASSIGNED", "PICKED_UP", "DELIVERING", "DELIVERED"];
    return statuses
      .map(
        (s) =>
          `<option value="${s}" ${s === current ? "selected" : ""}>${s}</option>`
      )
      .join("");
  }

  async function loadDeliveries() {
    try {
      const data = await apiRequest("/deliveries", { method: "GET" });
      deliveriesCache = Array.isArray(data) ? data : [];
      renderDeliveries();
    } catch (err) {
      console.error("Lỗi load deliveries:", err);
      alert("Không tải được Delivery.");
    }
  }

  async function updateDeliveryStatus(id, status) {
    try {
      await apiRequest(`/deliveries/${id}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await loadDeliveries();
    } catch (err) {
      console.error("Lỗi cập nhật delivery:", err);
      alert("Không cập nhật được trạng thái giao hàng.");
    }
  }

  deliveryStatusFilter.addEventListener("change", renderDeliveries);
  btnReloadDeliveries.addEventListener("click", loadDeliveries);

  /* ============ EMPLOYEE SECTION ============ */
  const employeeTableBody = document.querySelector("#employeeTable tbody");
  const employeeEmpty = document.getElementById("employeeEmpty");
  const btnReloadEmployees = document.getElementById("btnReloadEmployees");
  const btnOpenAddEmployee = document.getElementById("btnOpenAddEmployee");

  const employeeModal = document.getElementById("employeeModal");
  const employeeModalTitle = document.getElementById("employeeModalTitle");
  const employeeForm = document.getElementById("employeeForm");
  const employeeIdInput = document.getElementById("employeeId");
  const employeeNameInput = document.getElementById("employeeName");
  const employeeRoleInput = document.getElementById("employeeRole");
  const employeePhoneInput = document.getElementById("employeePhone");
  const employeeStatusInput = document.getElementById("employeeStatus");
  const btnCancelEmployee = document.getElementById("btnCancelEmployee");

  let employeesCache = [];

  function renderEmployees() {
    employeeTableBody.innerHTML = "";

    if (!employeesCache.length) {
      employeeEmpty.style.display = "block";
      return;
    } else {
      employeeEmpty.style.display = "none";
    }

    employeesCache.forEach((e) => {
      const badgeClass =
        e.status === "ACTIVE" ? "badge success" : "badge cancelled";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${e.id}</td>
        <td>${e.name || "-"}</td>
        <td>${e.role || "-"}</td>
        <td>${e.phone || "-"}</td>
        <td><span class="badge ${badgeClass}">${e.status}</span></td>
        <td>
          <button class="btn secondary btn-edit-employee" data-id="${e.id}">Sửa</button>
          <button class="btn primary btn-delete-employee" data-id="${e.id}">Xóa</button>
        </td>
      `;
      employeeTableBody.appendChild(tr);
    });

    employeeTableBody
      .querySelectorAll(".btn-edit-employee")
      .forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.getAttribute("data-id");
          openEmployeeModalEdit(id);
        });
      });

    employeeTableBody
      .querySelectorAll(".btn-delete-employee")
      .forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.getAttribute("data-id");
          if (confirm("Xóa nhân viên này?")) deleteEmployee(id);
        });
      });
  }

  async function loadEmployees() {
    try {
      const data = await apiRequest("/employees", { method: "GET" });
      employeesCache = Array.isArray(data) ? data : [];
      renderEmployees();
    } catch (err) {
      console.error("Lỗi load employees:", err);
      alert("Không tải được Employees.");
    }
  }

  function openEmployeeModalAdd() {
    employeeModalTitle.textContent = "Thêm nhân viên";
    employeeIdInput.value = "";
    employeeNameInput.value = "";
    employeeRoleInput.value = "";
    employeePhoneInput.value = "";
    employeeStatusInput.value = "ACTIVE";
    employeeModal.classList.remove("hidden");
  }

  function openEmployeeModalEdit(id) {
    const e = employeesCache.find((x) => String(x.id) === String(id));
    if (!e) return;

    employeeModalTitle.textContent = "Sửa nhân viên";
    employeeIdInput.value = e.id;
    employeeNameInput.value = e.name || "";
    employeeRoleInput.value = e.role || "";
    employeePhoneInput.value = e.phone || "";
    employeeStatusInput.value = e.status || "ACTIVE";
    employeeModal.classList.remove("hidden");
  }

  function closeEmployeeModal() {
    employeeModal.classList.add("hidden");
  }

  employeeForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = employeeIdInput.value;
    const body = {
      name: employeeNameInput.value.trim(),
      role: employeeRoleInput.value.trim(),
      phone: employeePhoneInput.value.trim(),
      status: employeeStatusInput.value,
    };

    if (!body.name || !body.role) {
      alert("Tên và vai trò là bắt buộc.");
      return;
    }

    try {
      if (id) {
        await apiRequest(`/employees/${id}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest("/employees", {
          method: "POST",
          body: JSON.stringify(body),
        });
      }
      closeEmployeeModal();
      await loadEmployees();
    } catch (err) {
      console.error("Lỗi lưu employee:", err);
      alert("Không lưu được nhân viên.");
    }
  });

  async function deleteEmployee(id) {
    try {
      await apiRequest(`/employees/${id}`, { method: "DELETE" });
      employeesCache = employeesCache.filter((e) => String(e.id) !== String(id));
      renderEmployees();
    } catch (err) {
      console.error("Lỗi xóa employee:", err);
      alert("Không xóa được nhân viên.");
    }
  }

  document
    .querySelector("#employeeModal .modal-overlay")
    .addEventListener("click", closeEmployeeModal);
  btnCancelEmployee.addEventListener("click", closeEmployeeModal);
  btnOpenAddEmployee.addEventListener("click", openEmployeeModalAdd);
  btnReloadEmployees.addEventListener("click", loadEmployees);

  /* ============ STATS SECTION ============ */
  const statsContainer = document.getElementById("statsContainer");
  const btnReloadStats = document.getElementById("btnReloadStats");

  async function loadStats() {
    try {
      const data = await apiRequest("/stats/summary", { method: "GET" });

      // Ví dụ backend trả:
      // { totalRevenue, totalOrders, successfulPayments, failedPayments,
      //   avgOrderValue, totalCustomers, totalEmployees, totalRestaurants }
      statsContainer.innerHTML = "";

      const items = [
        ["Tổng doanh thu", data.totalRevenue, "₫"],
        ["Tổng số đơn", data.totalOrders, ""],
        ["Thanh toán thành công", data.successfulPayments, ""],
        ["Thanh toán thất bại", data.failedPayments, ""],
        ["Giá trị đơn trung bình", data.avgOrderValue, "₫"],
        ["Tổng khách hàng", data.totalCustomers, ""],
        ["Số nhân viên", data.totalEmployees, ""],
        ["Số nhà hàng", data.totalRestaurants, ""],
      ];

      items.forEach(([title, value, unit]) => {
        const card = document.createElement("div");
        card.className = "stat-card";
        card.innerHTML = `
          <div class="stat-title">${title}</div>
          <div class="stat-value">${
            value != null ? formatMoneyMaybe(value, unit) : "-"
          }</div>
        `;
        statsContainer.appendChild(card);
      });
    } catch (err) {
      console.error("Lỗi load stats:", err);
      alert("Không tải được thống kê.");
    }
  }

  btnReloadStats.addEventListener("click", loadStats);

  /* ============ HELPERS ============ */

  function formatMoney(value) {
    if (value == null || isNaN(value)) return "-";
    return value.toLocaleString("vi-VN") + " ₫";
  }

  function formatMoneyMaybe(value, unit) {
    if (value == null || isNaN(value)) return "-";
    const formatted = value.toLocaleString("vi-VN");
    return unit === "₫" ? `${formatted} ₫` : formatted;
  }

  /* ============ INIT ============ */
  (async function init() {
    await loadMiniStats();
    showSection("orders"); // default
  })();
});
