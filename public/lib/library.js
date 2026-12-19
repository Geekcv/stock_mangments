const connect_db = require("./connect_db/db_connect.js");
const libFunc = require("./functions.js");
const jwt = require("jsonwebtoken");
const query = require("./connect_db/queries.js");
const db_query = require("./connect_db/query_wrapper.js");
const path = require("path");
const runCron = require("./run_cron/crons.js");
const cron = require("node-cron");
// const auth = require('./authentication/connect.js');

// var fs = require('fs');
// const fetch = require('node-fetch');
// const db_connector = require('./connect_db/config.js');
// const { update } = require('bower/lib/commands/index.js');
// var shortid = require('shortid');
// const auth_config = require('./authentication/config.js');
// const auth = require('./authentication/connect.js');
const ExcelJS = require("exceljs");
// const moment = require('moment-timezone');
const queries = require("./connect_db/queries.js");
const PDFDocument = require("pdfkit");
const functions = require("./functions.js");

const JWT_SECRET = process.env.JWT_SECRET;

module.exports = function () {
  this.common_fn = common_fn;
};

/**
 *  Description :  Common Data Base Functions
 */
let common_fn = {
  /**
   * New API Creation
   *
   */

  re_user: registerUser,
  lo_ap_us: loginUser,

  // shop
  cr_shop: createShop,
  fe_shop: fetchShops,
  fe_or_details: getShopOrders,
  // order (Purchase order)
  cr_final_order: createFinalOrder,
  fe_all_req_counter: getAllCounterRequestsByShop,
  fe_dep_by_admin: fetchDepartmentsByShop,
  fe_cat_con_by_admin: fetchCountersAndCategoriesByShop,
  verfiy_challan: verifyChalan,
  fetch_order_challan: getShopChalanFullDetails,
  ass_sweets_con: assignSweetToCounter,

  // counter
  cr_counter: createCounter,
  fe_counter: fetchCounters,
  fe_order_req: getCounterRequests,
  cr_counter_req: createCounterRequest,
  fe_all_my_sweets: fetchCounterSweets,

  // supplier
  cr_supplier: createSupplier,
  fe_supplier: fetchSuppliers,
  fe_my_ord: getSupplierOrders,
  up_ord_stu: updateOrderStatus,
  up_or_items: updateOrderItemsBySupplier,
  //Challan
  cr_challan: createChalan,
  fe_challan: getAllChalans,

  // Department
  cr_dep: createDepartment,
  fe_dep: fetchDepartments,

  //Category
  cr_cat: createCategory,
  fe_cat: fetchAllCategories,

  // Products
  cr_sweets: createSweet,
  fe_sweets: fetchAllSweets,

  //Inventory
  add_in: addStock,
  fet_inv: getInventory,
  fet_stock_his: getStockHistory,

  //pdf
  dow_pdf: downloadOrderPDF,
  dow_ch_pdf: downloadChalanPDF,
  dow_ord_req: downloadOrderRequestPDF,
  de_department_slip: downloadDepartmentSlipPDF,

  // dhasboard
  fe_dash: getDashboardData,
  fe_dash_role: getDashboardDatarole,
  fe_counter_dash: getCounterDashboardRequests,

  // profile
  fe_pro: getProfile,
  up_profile: updateProfile,

  // notificatiosn
  fe_notif: getNotifications,
  read_notify: markNotificationRead,

  // expaire
  fe_expairy_items: fetchExpiryLogs,

  // admin side
  // back_data: backupAPI,
  // restore_data: restoreAPI, // delete table and restore
  // de_data: deleteAPI, // hard reset and backup
  de_ness_data: deleteAPIforcleandata,

  reorder_remaining: reorderRemaining,
  cancel_remaining: cancelRemaining,

  cr_unit:createUnit,
  fe_unit:getUnits,
  del_unit:deleteUnit
};

const schema = "sms";
async function registerUser(req, res) {
  console.log("request", req);

  const tablename = schema + ".users";

  const name = req.data.name;
  const email = req.data.email;
  const phone = req.data.phone;
  const password = req.data.password;
  const role = req.data.role;
  const counter_id = req.data.counter_id || null;

  // Validation
  if (!name || !email || !phone || !password || !role) {
    const resp = { status: 1, msg: "Missing required fields" };
    return libFunc.sendResponse(res, resp);
  }

  // Check email
  const checkEmail = await checkEmailExist(email);

  if (checkEmail) {
    const resp = { status: 1, msg: "Email already exists" };
    return libFunc.sendResponse(res, resp);
  }

  // Check mobile
  const checkMobile = await checkMobileExist(phone);

  if (checkMobile) {
    const resp = { status: 1, msg: "Mobile already exists" };
    return libFunc.sendResponse(res, resp);
  }

  // Role validation
  // const validRoles = ["ADMIN", "COUNTER_USER", "SUPPLIER"];
  const validRoles = ["ADMIN", "SHOP_ADMIN", "COUNTER_USER", "SUPPLIER"];

  if (!validRoles.includes(role)) {
    const resp = { status: 1, msg: "Invalid role" };
    return libFunc.sendResponse(res, resp);
  }

  // Insert Data
  const columns = {
    name: name.trim().replaceAll("'", "`"),
    email: email.trim(),
    phone: phone.trim(),
    password: password.trim(),
    role: role,
    counter_id: counter_id || 0,
  };

  const resp = await db_query.addData(
    tablename,
    columns,
    req.data.row_id,
    "Users",
  );

  return libFunc.sendResponse(res, resp);
}
async function checkEmailExist(email) {
  const query = `
    SELECT row_id
    FROM sms.users
    WHERE email = '${email}'
  `;

  const result = await queries.custom_query(query);
  console.log("res", result);

  return result.length > 0;
}

async function checkMobileExist(phone) {
  const query = `
    SELECT row_id
    FROM sms.users
    WHERE phone = '${phone}'
  `;

  const result = await queries.custom_query(query);
  console.log("res", result);

  return result.length > 0;
}

async function loginUser(req, res) {
  console.log("req", req);

  try {
    const username = req.data.email || req.data.phone;
    const password = req.data.password;

    if (!username || !password) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Email/Phone and Password required",
      });
    }

    const query = `
      SELECT row_id,name,email,phone,password,role,counter_id,shop_id,supplier_id
      FROM sms.users
      WHERE email = '${req.data.email}' OR phone = '${req.data.phone}'
      LIMIT 1
    `;

    const result = await queries.custom_query(query);
    console.log("result", result);

    if (result.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "User not found",
      });
    }

    const user = result[0];

    // Password match
    if (user.password !== password) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid password",
      });
    }

    // JWT Payload
    const jwtData = {
      userId: user.row_id,
      role: user.role,
      counterId: user.counter_id,
      shopId: user.shop_id,
      supplierId: user.supplier_id,
    };

    const token = jwt.sign(jwtData, JWT_SECRET, { expiresIn: "3d" });

    let response = {
      status: 0,
      msg: "Login Successful",
      data: {
        token: token,
        user_id: user.row_id,
        role: user.role,
        counter_id: user.counter_id,
        shop_id: user.shop_id,
        supplier_id: user.supplier_id,
      },
    };
    console.log("res", response);

    return libFunc.sendResponse(res, response);
  } catch (error) {
    console.error("Login Error", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Server error",
    });
  }
}

async function createShop(req, res) {
  try {
    const user = req.data;

    const shopTable = schema + ".shops";
    const userTable = schema + ".users";

    const {
      row_id, // ✅ NEW (for update)
      shop_name,
      address = "",
      city = "",
      state = "",
      pincode = "",
      phone,
      email,
      gst_number = "",
      owner_name,
      logo_url = "",
      password,
    } = req.data || {};

    //  Role validation
    if (user.user_role !== "ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only admin can create shop",
      });
    }

    //  Validation
    if (!shop_name || !owner_name || !email || !phone) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop + Owner details required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();

    // ================================
    // ✅ START TRANSACTION
    // ================================
    await connect_db.query("BEGIN");

    // 🔵 UPDATE FLOW (ONLY THIS CHANGED)
    // =====================================
    if (row_id) {
      // check shop exist
      const shopCheck = await db_query.customQuery(`
    SELECT * FROM ${shopTable}
    WHERE row_id = '${row_id}'
  `);

      if (!shopCheck.data?.length) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop not found",
        });
      }

      // Check duplicate phone during update
      const existingPhone = await db_query.customQuery(`
        SELECT row_id FROM ${userTable}
        WHERE phone = '${cleanPhone}'
        AND shop_id != '${row_id}'
      `);

      if (existingPhone.data?.length > 0) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      // Check duplicate email during update
      const existingEmail = await db_query.customQuery(`
        SELECT row_id FROM ${userTable}
        WHERE LOWER(email) = LOWER('${cleanEmail}')
        AND shop_id != '${row_id}'
      `);

      if (existingEmail.data?.length > 0) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }

      // ✅ CUSTOM UPDATE QUERY (no addData)
      await db_query.customQuery(`
    UPDATE ${shopTable}
    SET 
      shop_name = '${shop_name.trim().replaceAll("'", "`")}',
      address = '${address.trim()}',
      city = '${city.trim()}',
      state = '${state.trim()}',
      pincode = '${pincode.trim()}',
      phone = '${cleanPhone}',
      email = '${cleanEmail}',
      gst_number = '${gst_number.trim()}',
      owner_name = '${owner_name.trim()}',
      logo_url = '${logo_url.trim()}'
    WHERE row_id = '${row_id}'
  `);

      // update shop admin user
      await db_query.customQuery(`
    UPDATE ${userTable}
    SET 
      name = '${owner_name}',
      email = '${cleanEmail}',
      phone = '${cleanPhone}',
      ${password ? `password = '${password}',` : ""}
      up_on = now()
    WHERE shop_id = '${row_id}'
    AND role = 'SHOP_ADMIN'
  `);

      await connect_db.query("COMMIT");

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Shop updated successfully",
      });
    }

    // =====================================
    // 🟢 EXISTING CREATE FLOW (UNCHANGED)
    // =====================================

    // Duplicate user check
    const existingUser = await db_query.customQuery(`
      SELECT phone, email FROM ${userTable}
      WHERE phone = '${cleanPhone}'
      OR email = '${cleanEmail}'
    `);

    if (existingUser.data?.length > 0) {
      const u = existingUser.data[0];

      if (u.phone === cleanPhone) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      if (u.email === cleanEmail) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }
    }

    //  Duplicate shop check
    const existingShop = await db_query.customQuery(`
      SELECT 1 FROM ${shopTable}
      WHERE LOWER(shop_name) = LOWER('${shop_name.trim()}')
    `);

    if (existingShop.data?.length > 0) {
      await connect_db.query("ROLLBACK");
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop already exists",
      });
    }

    const shopRowId = libFunc.randomid();

    // Create Shop
    const shopResp = await db_query.addData(shopTable, {
      row_id: shopRowId,
      shop_name: shop_name.trim().replaceAll("'", "`"),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
      phone: cleanPhone,
      email: cleanEmail,
      gst_number: gst_number.trim(),
      owner_name: owner_name.trim(),
      logo_url: logo_url.trim(),
      is_active: true,
    });

    if (shopResp.status !== 0) {
      await connect_db.query("ROLLBACK");
      return libFunc.sendResponse(res, shopResp);
    }

    // Create SHOP_ADMIN
    const userResp = await db_query.addData(userTable, {
      row_id: libFunc.randomid(),
      name: owner_name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: password.trim(),
      role: "SHOP_ADMIN",
      shop_id: shopRowId,
    });

    if (userResp.status !== 0) {
      await connect_db.query("ROLLBACK");
      return libFunc.sendResponse(res, userResp);
    }

    await connect_db.query("COMMIT");

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Shop and Shop Admin created successfully",
      data: { shop_id: shopRowId },
    });
  } catch (error) {
    try {
      await connect_db.query("ROLLBACK");
    } catch (e) {}

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function createCounter(req, res) {
//   try {
//     console.log("request", req.data);

//     const counterTable = schema + ".counters";
//     const userTable = schema + ".users";

//     const {
//       shop_id,
//       counter_name,
//       location = "",
//       name,
//       email,
//       phone,
//       password,
//     } = req.data || {};

//     //  Validation
//     if (!shop_id || !counter_name || !name || !email || !phone || !password) {
//       console.log("Required fields missing");
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Required fields missing",
//       });
//     }

//     //  Duplicate check (like supplier)
//     const existingUser = await db_query.customQuery(`
//       SELECT phone, email FROM ${userTable}
//       WHERE phone = '${phone.trim()}'
//       OR email = '${email.trim()}'
//     `);

//     console.log("existingUser", existingUser);

//     if (existingUser.data && existingUser.data.length > 0) {
//       const user = existingUser.data[0];

//       if (user.phone === phone.trim()) {
//         console.log("Phone already exists");
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Phone already exists",
//         });
//       }

//       if (user.email === email.trim()) {
//         console.log("Email already exists");
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Email already exists",
//         });
//       }
//     }

//     //  BEGIN TRANSACTION
//     await connect_db.query("BEGIN TRANSACTION");

//     const counterRowId = libFunc.randomid();

//     //  Insert Counter
//     const counterColumns = {
//       row_id: counterRowId,
//       shop_id: shop_id.trim(),
//       counter_name: counter_name.trim().replaceAll("'", "`"),
//       location: location.trim(),
//     };

//     const counterResp = await db_query.addData(counterTable, counterColumns);

//     if (counterResp.status === 0) {
//       //  Insert User
//       const userColumns = {
//         row_id: libFunc.randomid(),
//         name: name.trim(),
//         email: email.trim(),
//         phone: phone.trim(),
//         password: password.trim(),
//         role: "COUNTER_USER",
//         counter_id: counterRowId,
//       };

//       const userResp = await db_query.addData(userTable, userColumns);

//       if (userResp.status === 0) {
//         //  SUCCESS
//         await connect_db.query("COMMIT");
//         console.log("Counter and counter user created successfully");

//         return libFunc.sendResponse(res, {
//           status: 0,
//           msg: "Counter and counter user created successfully",
//           data: {
//             counter_id: counterRowId,
//           },
//         });
//       } else {
//         //  User insert failed
//         await connect_db.query("ROLLBACK");
//         return libFunc.sendResponse(res, userResp);
//       }
//     } else {
//       //  Counter insert failed
//       await connect_db.query("ROLLBACK");
//       return libFunc.sendResponse(res, counterResp);
//     }
//   } catch (error) {
//     console.log("createCounter error:", error);

//     await connect_db.query("ROLLBACK");

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg:
//         error.code === "23505"
//           ? "Duplicate entry (phone/email already exists)"
//           : "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function createCounter(req, res) {
  try {
    console.log("request", req.data);

    const counterTable = schema + ".counters";
    const userTable = schema + ".users";

    const {
      row_id, // ✅ NEW (for update)
      shop_id,
      counter_name,
      location = "",
      name,
      email,
      phone,
      password,
    } = req.data || {};

    const loggedInUser = req.data;

    // Role validation
    if (!["ADMIN", "SHOP_ADMIN"].includes(loggedInUser.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // Resolve Shop ID
    let finalShopId;

    if (loggedInUser.user_role === "ADMIN") {
      if (!shop_id) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "shop_id is required for admin",
        });
      }
      finalShopId = shop_id.trim();
    }

    if (loggedInUser.user_role === "SHOP_ADMIN") {
      if (shop_id && shop_id !== loggedInUser.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "You can only create counter in your shop",
        });
      }
      finalShopId = loggedInUser.shopId;
    }

    // Validation
    if (!finalShopId || !counter_name || !name || !email || !phone) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Required fields missing",
      });
    }

    // ================================
    // BEGIN TRANSACTION
    // ================================
    await connect_db.query("BEGIN");

    // =====================================
    // 🔵 UPDATE FLOW (CUSTOM QUERY ONLY)
    // =====================================
    if (row_id) {
      // check counter exists
      const counterCheck = await db_query.customQuery(`
    SELECT * FROM ${counterTable}
    WHERE row_id = '${row_id}'
  `);

      if (!counterCheck.data?.length) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Counter not found",
        });
      }

      // Check duplicate phone during update
      const existingPhone = await db_query.customQuery(`
        SELECT row_id FROM ${userTable}
        WHERE phone = '${phone.trim()}'
        AND counter_id != '${row_id}'
      `);

      if (existingPhone.data?.length > 0) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      // Check duplicate email during update
      const existingEmail = await db_query.customQuery(`
        SELECT row_id FROM ${userTable}
        WHERE LOWER(email) = LOWER('${email.trim()}')
        AND counter_id != '${row_id}'
      `);

      if (existingEmail.data?.length > 0) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }

      // ✅ CUSTOM UPDATE QUERY (no addData)
      await db_query.customQuery(`
    UPDATE ${counterTable}
    SET 
      shop_id = '${finalShopId}',
      counter_name = '${counter_name.trim().replaceAll("'", "`")}',
      location = '${location.trim()}',
      up_on = now()
    WHERE row_id = '${row_id}'
  `);

      // update counter user
      await db_query.customQuery(`
    UPDATE ${userTable}
    SET 
      name = '${name}',
      email = '${email}',
      phone = '${phone}',
      ${password ? `password = '${password}',` : ""}
      up_on = now()
    WHERE counter_id = '${row_id}'
    AND role = 'COUNTER_USER'
  `);

      await connect_db.query("COMMIT");

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Counter updated successfully",
      });
    }

    // =====================================
    // 🟢 EXISTING CREATE FLOW (UNCHANGED)
    // =====================================

    // Duplicate check
    const existingUser = await db_query.customQuery(
      `SELECT phone, email FROM ${userTable}
       WHERE phone = '${phone.trim()}' OR email = '${email.trim()}'`,
    );

    if (existingUser.data && existingUser.data.length > 0) {
      const user = existingUser.data[0];

      if (user.phone === phone.trim()) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      if (user.email === email.trim()) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }
    }

    const counterRowId = libFunc.randomid();

    // Insert Counter
    const counterColumns = {
      row_id: counterRowId,
      shop_id: finalShopId,
      counter_name: counter_name.trim().replaceAll("'", "`"),
      location: location.trim(),
    };

    const counterResp = await db_query.addData(counterTable, counterColumns);

    if (counterResp.status !== 0) {
      await connect_db.query("ROLLBACK");
      return libFunc.sendResponse(res, counterResp);
    }

    // Insert Counter User
    const userColumns = {
      row_id: libFunc.randomid(),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password: password.trim(),
      role: "COUNTER_USER",
      counter_id: counterRowId,
      shop_id: finalShopId,
    };

    const userResp = await db_query.addData(userTable, userColumns);

    if (userResp.status !== 0) {
      await connect_db.query("ROLLBACK");
      return libFunc.sendResponse(res, userResp);
    }

    await connect_db.query("COMMIT");

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Counter and counter user created successfully",
      data: {
        counter_id: counterRowId,
      },
    });
  } catch (error) {
    console.log("createCounter error:", error);

    await connect_db.query("ROLLBACK");

    return libFunc.sendResponse(res, {
      status: 1,
      msg:
        error.code === "23505"
          ? "Duplicate entry (phone/email already exists)"
          : error.message || "Something went wrong",
    });
  }
}

async function createSupplier(req, res) {
  const debugId = `SUPPLIER_${Date.now()}`;
  let transactionStarted = false;

  try {
    console.log(`\n========== ${debugId} START ==========`);

    const supplierTable = schema + ".suppliers";
    const userTable = schema + ".users";

    const {
      row_id,
      supplier_name,
      phone,
      email,
      address = "",
      password,
    } = req.data || {};

    // 1. REQUEST DEBUG
    console.log(`[${debugId}] Request received`, {
      row_id,
      supplier_name,
      phone,
      email,
      address,
      passwordProvided: !!password,
    });

    console.log(`[${debugId}] Tables`, {
      supplierTable,
      userTable,
    });

    // 2. VALIDATION
    if (!supplier_name || !email || !phone) {
      console.log(`[${debugId}] VALIDATION FAILED: Required fields missing`);

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Required fields missing",
      });
    }

    console.log(`[${debugId}] Validation passed`);

    // 3. BEGIN TRANSACTION
    console.log(`[${debugId}] Starting transaction`);

    await connect_db.query("BEGIN TRANSACTION");
    transactionStarted = true;

    console.log(`[${debugId}] Transaction started successfully`);

    // =====================================
    // UPDATE FLOW
    // =====================================
    if (row_id) {
      console.log(`[${debugId}] UPDATE FLOW STARTED`, { row_id });

      // 4. CHECK SUPPLIER EXISTS
      console.log(`[${debugId}] Checking supplier existence`);

      const supplierCheck = await db_query.customQuery(`
        SELECT row_id FROM ${supplierTable}
        WHERE row_id = '${row_id}'
      `);

      console.log(`[${debugId}] Supplier check result`, {
        status: supplierCheck.status,
        count: supplierCheck.data?.length || 0,
      });

      if (!supplierCheck.data?.length) {
        console.log(`[${debugId}] Supplier not found`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier not found",
        });
      }

      // 5. CHECK DUPLICATE PHONE
      console.log(`[${debugId}] Checking duplicate phone`);

      const existingPhone = await db_query.customQuery(`
        SELECT row_id FROM ${supplierTable}
        WHERE phone = '${phone.trim()}'
        AND row_id != '${row_id}'

        UNION

        SELECT row_id FROM ${userTable}
        WHERE phone = '${phone.trim()}'
        AND (supplier_id IS NULL OR supplier_id != '${row_id}')
      `);

      console.log(`[${debugId}] Phone duplicate check result`, {
        status: existingPhone.status,
        count: existingPhone.data?.length || 0,
        matches: existingPhone.data?.map((item) => item.row_id),
      });

      if (existingPhone.data?.length > 0) {
        console.log(`[${debugId}] DUPLICATE PHONE FOUND`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      console.log(`[${debugId}] Phone is available`);

      // 6. CHECK DUPLICATE EMAIL
      console.log(`[${debugId}] Checking duplicate email`);

      const existingEmail = await db_query.customQuery(`
        SELECT row_id FROM ${supplierTable}
        WHERE LOWER(email) = LOWER('${email.trim()}')
        AND row_id != '${row_id}'

        UNION

        SELECT row_id FROM ${userTable}
        WHERE LOWER(email) = LOWER('${email.trim()}')
        AND (supplier_id IS NULL OR supplier_id != '${row_id}')
      `);

      console.log(`[${debugId}] Email duplicate check result`, {
        status: existingEmail.status,
        count: existingEmail.data?.length || 0,
        matches: existingEmail.data?.map((item) => item.row_id),
      });

      if (existingEmail.data?.length > 0) {
        console.log(`[${debugId}] DUPLICATE EMAIL FOUND`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }

      console.log(`[${debugId}] Email is available`);

      // 7. UPDATE SUPPLIER
      console.log(`[${debugId}] Updating supplier table`);

      const supplierUpdate = await db_query.customQuery(`
        UPDATE ${supplierTable}
        SET
          supplier_name = '${supplier_name.trim().replaceAll("'", "`")}',
          phone = '${phone.trim()}',
          email = '${email.trim()}',
          address = '${address.trim()}',
          up_on = now()
        WHERE row_id = '${row_id}'
      `);

      console.log(`[${debugId}] Supplier update query completed`, {
        status: supplierUpdate.status,
        data: supplierUpdate.data,
      });

      // 8. UPDATE SUPPLIER USER
      console.log(`[${debugId}] Updating supplier user`);

      const userUpdate = await db_query.customQuery(`
        UPDATE ${userTable}
        SET
          name = '${supplier_name}',
          email = '${email}',
          phone = '${phone}',
          ${password ? `password = '${password}',` : ""}
          up_on = now()
        WHERE supplier_id = '${row_id}'
        AND role = 'SUPPLIER'
      `);

      console.log(`[${debugId}] Supplier user update query completed`, {
        status: userUpdate.status,
        data: userUpdate.data,
      });

      // 9. COMMIT
      console.log(`[${debugId}] Committing update transaction`);

      await connect_db.query("COMMIT");
      transactionStarted = false;

      console.log(`[${debugId}] UPDATE SUCCESS`);
      console.log(`========== ${debugId} END ==========\n`);

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Supplier updated successfully",
      });
    }

    // =====================================
    // CREATE FLOW
    // =====================================
    console.log(`[${debugId}] CREATE FLOW STARTED`);

    // 10. PASSWORD VALIDATION
    if (!password) {
      console.log(`[${debugId}] CREATE FAILED: Password missing`);

      await connect_db.query("ROLLBACK");
      transactionStarted = false;

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Password is required",
      });
    }

    // 11. CHECK DUPLICATE PHONE / EMAIL IN USERS
    console.log(`[${debugId}] Checking existing user phone/email`);

    const existingUser = await db_query.customQuery(`
      SELECT phone, email FROM ${userTable}
      WHERE phone = '${phone.trim()}'
      OR email = '${email.trim()}'
    `);

    console.log(`[${debugId}] Existing user check result`, {
      status: existingUser.status,
      count: existingUser.data?.length || 0,
      matches: existingUser.data?.map((item) => ({
        phone: item.phone,
        email: item.email,
      })),
    });

    if (existingUser.data && existingUser.data.length > 0) {
      const user = existingUser.data[0];

      if (user.phone === phone.trim()) {
        console.log(`[${debugId}] CREATE FAILED: Phone already exists`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Phone already exists",
        });
      }

      if (user.email === email.trim()) {
        console.log(`[${debugId}] CREATE FAILED: Email already exists`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Email already exists",
        });
      }
    }

    // 12. GENERATE SUPPLIER ID
    const supplierRowId = libFunc.randomid();

    console.log(`[${debugId}] Generated supplier ID`, {
      supplierRowId,
    });

    // 13. INSERT SUPPLIER
    const supplierColumns = {
      row_id: supplierRowId,
      supplier_name: supplier_name.trim().replaceAll("'", "`"),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
    };

    console.log(`[${debugId}] Inserting supplier record`, {
      ...supplierColumns,
    });

    const supplierResp = await db_query.addData(supplierTable, supplierColumns);

    console.log(`[${debugId}] Supplier insert response`, {
      status: supplierResp.status,
      msg: supplierResp.msg,
      data: supplierResp.data,
    });

    if (supplierResp.status === 0) {
      // 14. INSERT SUPPLIER USER
      const userColumns = {
        row_id: libFunc.randomid(),
        name: supplier_name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password.trim(),
        role: "SUPPLIER",
        supplier_id: supplierRowId,
      };

      // Do not log password or userColumns directly.
      console.log(`[${debugId}] Inserting supplier user`, {
        row_id: userColumns.row_id,
        name: userColumns.name,
        email: userColumns.email,
        phone: userColumns.phone,
        role: userColumns.role,
        supplier_id: userColumns.supplier_id,
      });

      const userResp = await db_query.addData(userTable, userColumns);

      console.log(`[${debugId}] Supplier user insert response`, {
        status: userResp.status,
        msg: userResp.msg,
        data: userResp.data,
      });

      if (userResp.status === 0) {
        // 15. COMMIT
        console.log(`[${debugId}] Committing create transaction`);

        await connect_db.query("COMMIT");
        transactionStarted = false;

        console.log(`[${debugId}] CREATE SUCCESS`, {
          supplier_id: supplierRowId,
        });

        console.log(`========== ${debugId} END ==========\n`);

        return libFunc.sendResponse(res, {
          status: 0,
          msg: "Supplier and supplier login created successfully",
          data: {
            supplier_id: supplierRowId,
          },
        });
      } else {
        console.log(`[${debugId}] Supplier user insert failed; rolling back`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        return libFunc.sendResponse(res, userResp);
      }
    } else {
      console.log(`[${debugId}] Supplier insert failed; rolling back`);

      await connect_db.query("ROLLBACK");
      transactionStarted = false;

      return libFunc.sendResponse(res, supplierResp);
    }
  } catch (error) {
    console.error(`\n========== ${debugId} ERROR ==========`);
    console.error(`[${debugId}] Error name:`, error.name);
    console.error(`[${debugId}] Error code:`, error.code);
    console.error(`[${debugId}] Error message:`, error.message);
    console.error(`[${debugId}] Error detail:`, error.detail);
    console.error(`[${debugId}] Error constraint:`, error.constraint);
    console.error(`[${debugId}] Error stack:`, error.stack);

    if (transactionStarted) {
      try {
        console.log(`[${debugId}] Rolling back transaction`);

        await connect_db.query("ROLLBACK");
        transactionStarted = false;

        console.log(`[${debugId}] Rollback successful`);
      } catch (rollbackError) {
        console.error(`[${debugId}] Rollback failed`, {
          message: rollbackError.message,
          code: rollbackError.code,
        });
      }
    }

    console.error(`========== ${debugId} END WITH ERROR ==========\n`);

    return libFunc.sendResponse(res, {
      status: 1,
      msg:
        error.code === "23505"
          ? "Duplicate entry (phone/email already exists)"
          : "Something went wrong",
      error: error.message,
    });
  }
}

// async function fetchShops(req, res) {
//   try {
//     const tablename = schema + ".shops";

//     const { city, state, search, shop_id } = req.data || {};
//     const user = req.data;

//     //  Role validation
//     if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     let conditions = ["is_active = true"];

//     //  ADMIN
//     if (user.user_role === "ADMIN") {
//       if (shop_id) {
//         conditions.push(`row_id = '${shop_id}'`);
//       }
//     }

//     //  SHOP_ADMIN /  COUNTER_USER
//     if (["SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
//       conditions.push(`row_id = '${user.shop_id}'`);
//     }

//     //  Filters
//     if (city) {
//       conditions.push(`LOWER(city) = LOWER('${city.replaceAll("'", "`")}')`);
//     }

//     if (state) {
//       conditions.push(`LOWER(state) = LOWER('${state.replaceAll("'", "`")}')`);
//     }

//     if (search) {
//       const safeSearch = search.replaceAll("'", "`");
//       conditions.push(`
//         (
//           LOWER(shop_name) LIKE LOWER('%${safeSearch}%')
//           OR LOWER(address) LIKE LOWER('%${safeSearch}%')
//           OR LOWER(city) LIKE LOWER('%${safeSearch}%')
//         )
//       `);
//     }

//     const whereClause =
//       conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

//     const query = `
//       SELECT
//         row_id,
//         shop_name,
//         address,
//         city,
//         state,
//         pincode,
//         phone,
//         email,
//         gst_number,
//         owner_name,
//         logo_url,
//         is_active,
//         cr_on,
//         up_on
//       FROM ${tablename}
//       ${whereClause}
//       ORDER BY shop_name ASC
//     `;

//     console.log("Final Query:", query);

//     const result = await db_query.customQuery(query, "fetch");

//     return libFunc.sendResponse(res, result);
//   } catch (error) {
//     console.log("fetchShops error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function fetchShops(req, res) {
  try {
    const tablename = schema + ".shops";
    const userTable = schema + ".users";

    const { city, state, search, shop_id } = req.data || {};
    const user = req.data;

    // Role validation
    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = ["s.is_active = true"];

    // ADMIN
    if (user.user_role === "ADMIN") {
      if (shop_id) {
        conditions.push(`s.row_id = '${shop_id}'`);
      }
    }

    // SHOP_ADMIN / COUNTER_USER
    if (["SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      conditions.push(`s.row_id = '${user.shop_id}'`);
    }

    // Filters
    if (city) {
      conditions.push(`LOWER(s.city) = LOWER('${city.replaceAll("'", "`")}')`);
    }

    if (state) {
      conditions.push(
        `LOWER(s.state) = LOWER('${state.replaceAll("'", "`")}')`,
      );
    }

    if (search) {
      const safeSearch = search.replaceAll("'", "`");

      conditions.push(`
        (
          LOWER(s.shop_name) LIKE LOWER('%${safeSearch}%')
          OR LOWER(s.address) LIKE LOWER('%${safeSearch}%')
          OR LOWER(s.city) LIKE LOWER('%${safeSearch}%')
        )
      `);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const query = `
      SELECT 
        s.row_id,
        s.shop_name,
        s.address,
        s.city,
        s.state,
        s.pincode,
        s.phone,
        s.email,
        s.gst_number,
        s.owner_name,
        s.logo_url,
        s.is_active,
        s.cr_on,
        s.up_on,

        u.password AS password
        
      FROM ${tablename} s

      LEFT JOIN ${userTable} u
        ON u.shop_id = s.row_id
        AND u.role = 'SHOP_ADMIN'

      ${whereClause}

      ORDER BY s.shop_name ASC
    `;

    console.log("Final Query:", query);

    const result = await db_query.customQuery(query, "fetch");

    console.log("result :", result);

    return libFunc.sendResponse(res, result);
  } catch (error) {
    console.log("fetchShops error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function fetchCounters(req, res) {
//   console.log("request", req);
//   try {
//     const { shopId } = req.data || {};
//     const user = req.data; //  FIX (req.data nahi)

//     const counterTable = schema + ".counters";
//     const shopTable = schema + ".shops";

//     //  Role validation
//     if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     let whereConditions = [];

//     //  ADMIN
//     if (user.user_role === "ADMIN") {
//       if (shopId) {
//         whereConditions.push(`c.shop_id = '${shopId}'`);
//       }
//     }

//     //  SHOP_ADMIN
//     if (user.user_role === "SHOP_ADMIN") {
//       //  Always use own shop_id (not request)
//       whereConditions.push(`c.shop_id = '${user.shopId}'`);
//     }

//     //  COUNTER_USER
//     if (user.user_role === "COUNTER_USER") {
//       whereConditions.push(`c.row_id = '${user.counterId}'`);
//     }

//     //  WHERE clause
//     const whereClause =
//       whereConditions.length > 0
//         ? `WHERE ${whereConditions.join(" AND ")}`
//         : "";

//     //  Final Query
//     const query = `
//       SELECT
//         c.row_id,
//         c.counter_name,
//         c.location,
//         c.shop_id,
//         s.shop_name
//       FROM ${counterTable} c
//       LEFT JOIN ${shopTable} s
//         ON s.row_id = c.shop_id
//       ${whereClause}
//       ORDER BY c.counter_name ASC
//     `;

//     console.log("Final Query:", query);

//     const result = await db_query.customQuery(query, "fetch all counter");

//     return libFunc.sendResponse(res, result);
//   } catch (error) {
//     console.log("fetchCounters error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function fetchCounters(req, res) {
  console.log("request", req);

  try {
    const { shopId } = req.data || {};
    const user = req.data;

    const counterTable = schema + ".counters";
    const shopTable = schema + ".shops";
    const userTable = schema + ".users";

    // Role validation
    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let whereConditions = [];

    // ADMIN
    if (user.user_role === "ADMIN") {
      if (shopId) {
        whereConditions.push(`c.shop_id = '${shopId}'`);
      }
    }

    // SHOP_ADMIN
    if (user.user_role === "SHOP_ADMIN") {
      whereConditions.push(`c.shop_id = '${user.shopId}'`);
    }

    // COUNTER_USER
    if (user.user_role === "COUNTER_USER") {
      whereConditions.push(`c.row_id = '${user.counterId}'`);
    }

    // WHERE clause
    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(" AND ")}`
        : "";

    // Final Query
    const query = `
      SELECT
        c.row_id,
        c.counter_name,
        c.location,
        c.shop_id,
        s.shop_name,

        u.phone AS user_phone,
        u.password AS password

      FROM ${counterTable} c

      LEFT JOIN ${shopTable} s
        ON s.row_id = c.shop_id

      LEFT JOIN ${userTable} u
        ON u.counter_id = c.row_id
        AND u.role = 'COUNTER_USER'

      ${whereClause}

      ORDER BY c.counter_name ASC
    `;

    const result = await db_query.customQuery(query, "fetch all counter");

    console.log("result Query:", result);

    return libFunc.sendResponse(res, result);
  } catch (error) {
    console.log("fetchCounters error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function fetchSuppliers(req, res) {
//   console.log("request", req);

//   const tablename = schema + ".suppliers";

//   const query = `
//     SELECT
//       row_id,
//       supplier_name,
//       phone,
//       email,
//       address
//     FROM ${tablename}
//     ORDER BY supplier_name ASC
//   `;

//   const result = await db_query.customQuery(query, "Supplier fetch");
//   console.log("results->", result);

//   return libFunc.sendResponse(res, result);
// }

async function fetchSuppliers(req, res) {
  console.log("request", req);

  const supplierTable = schema + ".suppliers";
  const userTable = schema + ".users";

  const query = `
    SELECT 
      s.row_id,
      s.supplier_name,
      s.phone,
      s.email,
      s.address,

      u.password AS password

    FROM ${supplierTable} s

    LEFT JOIN ${userTable} u
      ON u.supplier_id = s.row_id
      AND u.role = 'SUPPLIER'

    ORDER BY s.supplier_name ASC
  `;

  const result = await db_query.customQuery(query, "Supplier fetch");

  console.log("results->", result);

  return libFunc.sendResponse(res, result);
}

async function createDepartment(req, res) {
  console.log("req", req);

  try {
    const tablename = schema + ".departments";

    const { row_id, department_name, description = "" } = req.data || {};

    const user = req.data;

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Validation
    // =====================================
    if (!department_name || !department_name.trim()) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Department name is required",
      });
    }

    const departmentName = department_name.trim().replaceAll("'", "`");

    const departmentDescription = description
      ? description.trim().replaceAll("'", "`")
      : "";

    // =====================================
    // UPDATE FLOW
    // =====================================
    if (row_id) {
      // Check department exists
      const existingDept = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE row_id = '${row_id}'
      `);

      if (!existingDept.data?.length) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Department not found",
        });
      }

      // Global duplicate check
      const duplicate = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE LOWER(department_name) = LOWER('${departmentName}')
        AND row_id != '${row_id}'
      `);

      if (duplicate.data?.length > 0) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Department already exists",
        });
      }

      // Update department
      await db_query.customQuery(`
        UPDATE ${tablename}
        SET
          department_name = '${departmentName}',
          description = '${departmentDescription}',
          up_on = now()
        WHERE row_id = '${row_id}'
      `);

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Department updated successfully",
      });
    }

    // =====================================
    // CREATE FLOW
    // =====================================

    // Global duplicate check
    const existing = await db_query.customQuery(`
      SELECT row_id
      FROM ${tablename}
      WHERE LOWER(department_name) = LOWER('${departmentName}')
    `);

    if (existing.data?.length > 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Department already exists",
      });
    }

    // Insert common department
    const columns = {
      row_id: libFunc.randomid(),
      department_name: departmentName,
      description: departmentDescription,
    };

    const resp = await db_query.addData(tablename, columns, null, "Department");

    return libFunc.sendResponse(res, resp);
  } catch (error) {
    console.log("createDepartment error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function fetchDepartments(req, res) {
  try {
    const deptTable = `${schema}.departments`;

    const user = req.data;
    console.log("re1", req);

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Fetch COMMON departments
    // =====================================
    const sql = `
      SELECT
        d.row_id,
        d.department_name,
        d.description,
        d.cr_on,
        d.up_on
      FROM ${deptTable} d
      ORDER BY d.department_name ASC
    `;

    console.log("Final Query:", sql);

    const dbRes = await db_query.customQuery(sql);

    return libFunc.sendResponse(res, dbRes);
  } catch (error) {
    console.log("fetchDepartments error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createCategory(req, res) {
  console.log("req", req);

  try {
    const tablename = schema + ".categories";
    const deptTable = schema + ".departments";

    const { row_id, department_id, category_name } = req.data || {};

    const user = req.data;

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Basic validation
    // =====================================
    if (!department_id || !category_name || !category_name.trim()) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Department and Category name required",
      });
    }

    const departmentId = department_id.trim();
    const categoryName = category_name.trim().replaceAll("'", "`");

    // =====================================
    // Check department exists
    // =====================================
    const deptCheck = await db_query.customQuery(`
      SELECT row_id
      FROM ${deptTable}
      WHERE row_id = '${departmentId}'
    `);

    if (!deptCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid department",
      });
    }

    // =====================================
    // UPDATE FLOW
    // =====================================
    if (row_id) {
      // Check category exists
      const catCheck = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE row_id = '${row_id}'
      `);

      if (!catCheck.data?.length) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Category not found",
        });
      }

      // Duplicate check
      // Same category name cannot exist
      // under the same department
      const duplicate = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE LOWER(category_name) = LOWER('${categoryName}')
        AND department_id = '${departmentId}'
        AND row_id != '${row_id}'
      `);

      if (duplicate.data?.length > 0) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Category already exists in this department",
        });
      }

      // Update category
      await db_query.customQuery(`
        UPDATE ${tablename}
        SET
          department_id = '${departmentId}',
          category_name = '${categoryName}',
          up_on = now()
        WHERE row_id = '${row_id}'
      `);

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Category updated successfully",
      });
    }

    // =====================================
    // CREATE FLOW
    // =====================================

    // Duplicate check
    const existing = await db_query.customQuery(`
      SELECT row_id
      FROM ${tablename}
      WHERE LOWER(category_name) = LOWER('${categoryName}')
      AND department_id = '${departmentId}'
    `);

    if (existing.data?.length > 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Category already exists in this department",
      });
    }

    // =====================================
    // Create common category
    // =====================================
    const columns = {
      row_id: libFunc.randomid(),
      department_id: departmentId,
      category_name: categoryName,
    };

    const resp = await db_query.addData(tablename, columns, null, "Category");

    return libFunc.sendResponse(res, resp);
  } catch (error) {
    console.log("createCategory error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function fetchAllCategories(req, res) {
  try {
    const user = req.data;
    const { department_id } = req.data || {};

    const categoryTable = `${schema}.categories`;
    const deptTable = `${schema}.departments`;

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Build WHERE condition
    // =====================================
    let whereConditions = [];

    if (department_id) {
      whereConditions.push(`c.department_id = '${department_id.trim()}'`);
    }

    const whereClause =
      whereConditions.length > 0
        ? `WHERE ${whereConditions.join(" AND ")}`
        : "";

    // =====================================
    // Fetch COMMON categories
    // =====================================
    const sql = `
      SELECT
        c.row_id,
        c.category_name,
        c.department_id,
        d.department_name,
        c.cr_on,
        c.up_on
      FROM ${categoryTable} c
      LEFT JOIN ${deptTable} d
        ON d.row_id = c.department_id
      ${whereClause}
      ORDER BY c.category_name ASC
    `;

    console.log("Final Query:", sql);

    const result = await db_query.customQuery(sql);

    return libFunc.sendResponse(res, result);
  } catch (error) {
    console.log("fetchAllCategories error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createSweet(req, res) {
  try {
    const tablename = schema + ".sweets";
    const categoryTable = schema + ".categories";
    const deptTable = schema + ".departments";
    const supplierTable = schema + ".suppliers";

    const {
      row_id,
      department_id,
      category_id,
      supplier_id,
      sweet_name,
      hindi_sweets_name = "",
      hsn_code = "",

      // Basic Unit
      unit = "KG",

      // Bulk Unit
      bulk_unit = "",
      bulk_conversion = 0,
      bulk_price = 0,

      price = 0,
      shelf_life_days = 0,
      description = "",
      image_url = "",
      return_type = "NONE",
    } = req.data || {};

    const user = req.data;

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Basic validation
    // =====================================
    if (
      !department_id ||
      !category_id ||
      !supplier_id ||
      !sweet_name ||
      !sweet_name.trim()
    ) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Department, Category, Supplier and Sweet name required",
      });
    }

    const departmentId = department_id.trim();
    const categoryId = category_id.trim();
    const supplierId = supplier_id.trim();

    const sweetName = sweet_name.trim().replaceAll("'", "`");

    const hindiSweetName = (hindi_sweets_name || "").trim();
    const hsnCode = (hsn_code || "").trim();

    // =====================================
    // UNIT VALIDATION
    // =====================================

    // Basic units - frontend static
    const BASIC_UNITS = ["KG", "GM", "PCS"];

    // Bulk units - frontend static
    const BULK_UNITS = ["BOX", "CARTON", "TRAY", "CONTAINER"];

    const basicUnit = String(unit || "KG")
      .trim()
      .toUpperCase();
    const bulkUnit = String(bulk_unit || "")
      .trim()
      .toUpperCase();

    const bulkConversionValue = Number(bulk_conversion) || 0;
    const basicPrice = Number(price) || 0;
    const bulkPriceValue = Number(bulk_price) || 0;

    // Validate Basic Unit
    // if (!BASIC_UNITS.includes(basicUnit)) {
    //   return libFunc.sendResponse(res, {
    //     status: 1,
    //     msg: "Invalid basic unit. Allowed units: KG, GM, PCS",
    //   });
    // }

    // Bulk Unit is optional
    // if (bulkUnit) {
    //   // Validate Bulk Unit
    //   if (!BULK_UNITS.includes(bulkUnit)) {
    //     return libFunc.sendResponse(res, {
    //       status: 1,
    //       msg: "Invalid bulk unit. Allowed units: BOX, CARTON, TRAY, CONTAINER",
    //     });
    //   }

    //   // Bulk conversion required when bulk unit is selected
    //   if (bulkConversionValue <= 0) {
    //     return libFunc.sendResponse(res, {
    //       status: 1,
    //       msg: "Bulk conversion must be greater than 0",
    //     });
    //   }
    // }

    // =====================================
    // Check Department exists
    // =====================================
    const deptCheck = await db_query.customQuery(`
      SELECT row_id
      FROM ${deptTable}
      WHERE row_id = '${departmentId}'
    `);

    if (!deptCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid department",
      });
    }

    // =====================================
    // Check Category exists
    // AND belongs to selected Department
    // =====================================
    const categoryCheck = await db_query.customQuery(`
      SELECT
        row_id,
        department_id,
        category_name
      FROM ${categoryTable}
      WHERE row_id = '${categoryId}'
      AND department_id = '${departmentId}'
    `);

    if (!categoryCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid category for selected department",
      });
    }

    // =====================================
    // Check Supplier exists
    // =====================================
    const supplierCheck = await db_query.customQuery(`
      SELECT row_id
      FROM ${supplierTable}
      WHERE row_id = '${supplierId}'
    `);

    if (!supplierCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid supplier",
      });
    }

    // =====================================
    // UPDATE FLOW
    // =====================================
    if (row_id) {
      // Check sweet exists
      const sweetCheck = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE row_id = '${row_id}'
      `);

      if (!sweetCheck.data?.length) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Sweet not found",
        });
      }

      // =====================================
      // Duplicate check
      // Same sweet cannot exist under
      // same category + supplier
      // =====================================
      const duplicate = await db_query.customQuery(`
        SELECT row_id
        FROM ${tablename}
        WHERE LOWER(sweet_name) = LOWER('${sweetName}')
        AND category_id = '${categoryId}'
        AND supplier_id = '${supplierId}'
        AND row_id != '${row_id}'
      `);

      if (duplicate.data?.length > 0) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Sweet already exists for this category and supplier",
        });
      }

      // =====================================
      // Update sweet
      // =====================================
      await db_query.customQuery(`
        UPDATE ${tablename}
        SET
          category_id = '${categoryId}',
          supplier_id = '${supplierId}',
          sweet_name = '${sweetName}',
          hindi_sweets_name = '${hindiSweetName}',
          hsn_code = '${hsnCode}',

          unit = '${basicUnit}',
          bulk_unit = ${bulkUnit ? `'${bulkUnit}'` : "NULL"},
          bulk_conversion = ${bulkUnit ? bulkConversionValue : "NULL"},
          price = ${basicPrice},
          bulk_price = ${bulkUnit ? bulkPriceValue : "NULL"},

          shelf_life_days = '${shelf_life_days}',
          description = '${description.trim().replaceAll("'", "`")}',
          image_url = '${image_url.trim().replaceAll("'", "`")}',
          return_type = '${return_type}',
          up_on = now()

        WHERE row_id = '${row_id}'
      `);

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Sweet updated successfully",
      });
    }

    // =====================================
    // CREATE FLOW
    // =====================================

    const existingSweet = await db_query.customQuery(`
      SELECT row_id
      FROM ${tablename}
      WHERE LOWER(sweet_name) = LOWER('${sweetName}')
      AND category_id = '${categoryId}'
      AND supplier_id = '${supplierId}'
    `);

    if (existingSweet.data?.length > 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Sweet already exists for this category and supplier",
      });
    }

    // =====================================
    // Create Common Sweet
    // =====================================
    const columns = {
      row_id: libFunc.randomid(),
      category_id: categoryId,
      supplier_id: supplierId,

      sweet_name: sweetName,
      hindi_sweets_name: hindiSweetName,
      hsn_code: hsnCode,

      // Basic Unit
      unit: basicUnit || "",

      // Bulk Unit
      bulk_unit: bulkUnit || "",
      bulk_conversion: bulkUnit ? bulkConversionValue : 0,

      // Prices
      price: basicPrice,
      bulk_price: bulkUnit ? bulkPriceValue : 0,

      shelf_life_days,
      description: description.trim(),
      image_url: image_url.trim(),
      return_type,
      is_active: true,
    };

    const resp = await db_query.addData(tablename, columns, null, "Sweet");

    return libFunc.sendResponse(res, resp);
  } catch (error) {
    console.log("createSweet error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function fetchAllSweets(req, res) {
  console.log(req);

  try {
    const user = req.data;

    const { category_id, department_id, supplier_id, search } = req.data || {};

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = ["s.is_active = true"];

    // =====================================
    // Filters
    // =====================================

    // Category filter
    if (category_id) {
      conditions.push(
        `s.category_id = '${category_id.trim().replaceAll("'", "`")}'`,
      );
    }

    // Department filter
    if (department_id) {
      conditions.push(
        `d.row_id = '${department_id.trim().replaceAll("'", "`")}'`,
      );
    }

    // Supplier filter
    if (supplier_id) {
      conditions.push(
        `s.supplier_id = '${supplier_id.trim().replaceAll("'", "`")}'`,
      );
    }

    // =====================================
    // COUNTER_USER
    // =====================================
    // Counter user should only see sweets
    // assigned to his counter.
    //
    // counter_sweets is the mapping table:
    // counter_id <-> sweet_id
    // =====================================

    let counterSweetJoin = "";

    if (user.user_role === "COUNTER_USER") {
      counterSweetJoin = `
        INNER JOIN ${schema}.counter_sweets cs
          ON cs.sweet_id = s.row_id
          AND cs.counter_id = '${user.counterId}'
          AND cs.is_active = true
      `;
    }

    // =====================================
    // Search
    // =====================================
    if (search) {
      const safeSearch = search.trim().replaceAll("'", "`");

      conditions.push(`
        (
          LOWER(s.sweet_name) LIKE LOWER('%${safeSearch}%')
          OR LOWER(c.category_name) LIKE LOWER('%${safeSearch}%')
          OR LOWER(d.department_name) LIKE LOWER('%${safeSearch}%')
          OR LOWER(sup.supplier_name) LIKE LOWER('%${safeSearch}%')
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    // =====================================
    // FINAL QUERY
    // =====================================
    const sql = `
      SELECT
        s.row_id,
        s.sweet_name,
        s.hindi_sweets_name,

        -- Basic Unit
        s.unit,
        s.hsn_code,

        -- Basic Price
        s.price,

        -- Bulk Unit Configuration
        s.bulk_unit,
        s.bulk_conversion,
        s.bulk_price,

        s.shelf_life_days,
        s.description,
        s.image_url,
        s.category_id,

        c.category_name,

        d.row_id AS department_id,
        d.department_name,

        s.supplier_id,
        sup.supplier_name,

        s.return_type,
        s.is_active,

        s.cr_on,
        s.up_on

      FROM ${schema}.sweets s

      LEFT JOIN ${schema}.categories c
        ON c.row_id = s.category_id

      LEFT JOIN ${schema}.departments d
        ON d.row_id = c.department_id

      LEFT JOIN ${schema}.suppliers sup
        ON sup.row_id = s.supplier_id

      ${counterSweetJoin}

      ${whereClause}

      ORDER BY s.cr_on DESC
    `;

    console.log("Final Query:", sql);

    const result = await db_query.customQuery(sql);

    console.log("results", result);

    return libFunc.sendResponse(res, result);
  } catch (error) {
    console.log("fetchAllSweets error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// ✔ IN → stock add
// ✔ OUT → stock reduce
// ✔ ADJUST → overwrite quantity

// ✔ min_stock, max_stock → optional
// ✔ expiry_date → only useful in IN
async function addStock(req, res) {
  try {
    const inventoryTable = schema + ".inventory";
    const transactionTable = schema + ".stock_transactions";
    const sweetTable = schema + ".sweets";
    const categoryTable = schema + ".categories";
    const deptTable = schema + ".departments";
    const counterTable = schema + ".counters";
    const userTable = schema + ".users";

    const {
      counter_id,
      sweet_id,
      transaction_type,
      quantity,
      expiry_date = null,
      reference_id = "",
      notes = "",
      min_stock = null,
      max_stock = null,
    } = req.data || {};

    const user = req.data;

    //  Role validation
    if (!["SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    if (!sweet_id || !transaction_type || !quantity) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Missing required fields",
      });
    }

    //  Resolve counter
    let finalCounterId =
      user.user_role === "COUNTER_USER" ? user.counterId : counter_id;

    if (!finalCounterId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "counter_id is required",
      });
    }

    // Counter check
    const counterCheck = await db_query.customQuery(`
      SELECT shop_id FROM ${counterTable}
      WHERE row_id = '${finalCounterId}'
    `);

    if (!counterCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid counter",
      });
    }

    const counterShopId = counterCheck.data[0].shop_id;

    if (user.user_role === "SHOP_ADMIN" && counterShopId !== user.shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unauthorized shop access",
      });
    }

    const qty = Number(quantity);

    if (isNaN(qty) || qty <= 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid quantity",
      });
    }

    const validTypes = ["IN", "OUT", "ADJUST"];

    if (!validTypes.includes(transaction_type)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid transaction type",
      });
    }

    // 🍬 Sweet validation
    const counterSweetTable = schema + ".counter_sweets";

    const sweetCheck = await db_query.customQuery(`
      SELECT
        cs.row_id,
        cs.counter_id,
        cs.sweet_id,
        cs.shop_id,
        cs.is_active,
        s.unit,
        s.bulk_unit,
        s.bulk_conversion
      FROM ${counterSweetTable} cs
      INNER JOIN ${sweetTable} s
        ON s.row_id = cs.sweet_id
      WHERE cs.counter_id = '${finalCounterId}'
        AND cs.sweet_id = '${sweet_id}'
        AND cs.shop_id = '${counterShopId}'
        AND cs.is_active = TRUE
    `);

    if (!sweetCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Sweet is not mapped to this counter",
      });
    }

    // 🍬 Sweet master unit
    const sweetData = sweetCheck.data[0];

    const baseUnit = sweetData.unit || "KG";

    // Frontend does not send unit.
    // Unit is maintained internally from sweets master data.
    const basicQty = qty;

    // 🟢 START TRANSACTION
    await connect_db.query("BEGIN");

    // 📦 Insert transaction
    await db_query.addData(
      transactionTable,
      {
        row_id: libFunc.randomid(),
        counter_id: finalCounterId,
        sweet_id,
        transaction_type,
        quantity: qty,
        unit: baseUnit,
        basic_quantity: basicQty,
        reference_id,
        notes,
      },
      null,
      "Stock Transaction",
    );

    // 📥 Get existing inventory
    const existing = await db_query.customQuery(`
      SELECT * FROM ${inventoryTable}
      WHERE counter_id = '${finalCounterId}'
      AND sweet_id = '${sweet_id}'
    `);

    let newQty = qty;
    let previousQty = 0;
    let minStockValue = 0;

    if (existing.data?.length) {
      const row = existing.data[0];

      previousQty = Number(row.quantity);
      minStockValue = Number(row.min_stock || 0);

      if (transaction_type === "IN") {
        newQty = previousQty + qty;
      } else if (transaction_type === "OUT") {
        if (previousQty < qty) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "Insufficient stock",
          });
        }

        newQty = previousQty - qty;
      } else {
        newQty = qty;
      }

      await db_query.addData(
        inventoryTable,
        {
          quantity: newQty,
          unit: baseUnit,
          basic_quantity: newQty,
          expiry_date,
          ...(min_stock !== null && { min_stock }),
          ...(max_stock !== null && { max_stock }),
        },
        row.row_id,
        "Inventory",
      );
    } else {
      if (transaction_type !== "IN") {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "No stock available",
        });
      }

      newQty = qty;
      previousQty = 0;
      minStockValue = Number(min_stock || 0);

      await db_query.addData(
        inventoryTable,
        {
          row_id: libFunc.randomid(),
          counter_id: finalCounterId,
          sweet_id,
          quantity: qty,
          unit: baseUnit,
          basic_quantity: qty,
          expiry_date,
          min_stock: min_stock || 0,
          max_stock: max_stock || 0,
        },
        null,
        "Inventory",
      );
    }

    // ✅ COMMIT
    await connect_db.query("COMMIT");

    // ==============================
    // 🔔 NOTIFICATIONS
    // ==============================

    // 👥 Get counter users
    const counterUsers = await db_query.customQuery(`
      SELECT row_id FROM ${userTable}
      WHERE counter_id = '${finalCounterId}'
    `);

    // 🔴 Out of stock
    if (newQty === 0) {
      for (let u of counterUsers.data || []) {
        await createNotification({
          user_id: u.row_id,
          title: "Out of Stock",
          message: "Item is out of stock",
          type: "STOCK",
          reference_id: sweet_id,
          priority: "HIGH",
        });
      }
    }

    // 🟡 Low stock (only when crossing threshold)
    else if (
      minStockValue > 0 &&
      newQty <= minStockValue &&
      previousQty > minStockValue
    ) {
      for (let u of counterUsers.data || []) {
        await createNotification({
          user_id: u.row_id,
          title: "Low Stock Alert",
          message: `Only ${newQty} items left`,
          type: "STOCK",
          reference_id: sweet_id,
          priority: "HIGH",
        });
      }
    }

    // ==============================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Stock updated successfully",
    });
  } catch (error) {
    console.log("addStock error:", error);

    try {
      await connect_db.query("ROLLBACK");
    } catch (e) {}

    return libFunc.sendResponse(res, {
      status: 1,
      msg: error.message || "Something went wrong",
    });
  }
}
// {
//   fn: 'common_fn',
//   se: 'add_in',
//   data: {
//     counter_id: '1774068978592_lPPR',
//     sweet_id: '1774066038515_Ojcp',
//     transaction_type: 'IN',
//     quantity: 50,
//     expiry_date: '2026-04-01',
//     reference_id: 'purchase_001',
//     notes: 'New stock added'
//   }
// }

async function getInventoryByCounter(req, res) {
  try {
    const inventoryTable = schema + ".inventory";
    const sweetTable = schema + ".sweets";
    const categoryTable = schema + ".categories";

    const { counter_id } = req.data || {};

    // 🔹 Validation
    if (!counter_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Counter ID required",
      });
    }

    // 🔹 Fetch Inventory with Sweet Details
    const result = await db_query.customQuery(`
      SELECT
        i.row_id AS inventory_id,
        i.counter_id,
        i.sweet_id,
        i.quantity,
        i.expiry_date,

        s.sweet_name,
        s.shelf_life_days,

        c.category_name

      FROM ${inventoryTable} i
      LEFT JOIN ${sweetTable} s 
        ON s.row_id = i.sweet_id
      LEFT JOIN ${categoryTable} c 
        ON c.row_id = s.category_id

      WHERE i.counter_id = '${counter_id.trim()}'
      ORDER BY s.sweet_name ASC
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Inventory fetched successfully",
      data: result.data || [],
    });
  } catch (error) {
    console.log("getInventoryByCounter error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function getStockHistory(req, res) {
  try {
    const transactionTable = schema + ".stock_transactions";
    const sweetTable = schema + ".sweets";
    const counterTable = schema + ".counters";
    const shopTable = schema + ".shops";
    const orderItemTable = schema + ".order_items";

    const user = req.data;

    const {
      counter_id,
      sweet_id,
      transaction_type,
      from_date,
      to_date,
      shop_id,
    } = req.data || {};

    // ==============================
    // ROLE VALIDATION
    // ==============================

    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = [];

    // ==============================
    // SHOP ADMIN
    // ==============================

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      // Only transactions from own shop
      conditions.push(
        `c.shop_id = '${user.shopId.trim().replaceAll("'", "`")}'`,
      );

      // Optional counter filter
      if (counter_id) {
        conditions.push(
          `st.counter_id = '${counter_id.trim().replaceAll("'", "`")}'`,
        );
      }
    }

    // ==============================
    // COUNTER USER
    // ==============================

    if (user.user_role === "COUNTER_USER") {
      if (!user.counterId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Counter ID not found in token",
        });
      }

      // Counter user can only see own counter
      conditions.push(
        `st.counter_id = '${user.counterId.trim().replaceAll("'", "`")}'`,
      );
    }

    // ==============================
    // ADMIN
    // ==============================

    if (user.user_role === "ADMIN") {
      // Optional shop filter
      if (shop_id) {
        conditions.push(`c.shop_id = '${shop_id.trim().replaceAll("'", "`")}'`);
      }

      // Optional counter filter
      if (counter_id) {
        conditions.push(
          `st.counter_id = '${counter_id.trim().replaceAll("'", "`")}'`,
        );
      }
    }

    // ==============================
    // SWEET FILTER
    // ==============================

    if (sweet_id) {
      conditions.push(
        `st.sweet_id = '${sweet_id.trim().replaceAll("'", "`")}'`,
      );
    }

    // ==============================
    // TRANSACTION TYPE
    // ==============================

    if (transaction_type) {
      conditions.push(
        `st.transaction_type = '${transaction_type
          .trim()
          .replaceAll("'", "`")
          .toUpperCase()}'`,
      );
    }

    // ==============================
    // DATE FILTER
    // ==============================

    if (from_date) {
      conditions.push(`st.cr_on >= '${from_date.trim().replaceAll("'", "`")}'`);
    }

    if (to_date) {
      conditions.push(`st.cr_on <= '${to_date.trim().replaceAll("'", "`")}'`);
    }

    // ==============================
    // WHERE
    // ==============================

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // ==============================
    // QUERY
    // ==============================

    const result = await db_query.customQuery(`
      SELECT

        st.row_id AS transaction_id,

        st.counter_id,
        c.counter_name,
        c.location,

        c.shop_id,
        sh.shop_name,
        sh.city,
        sh.state,

        st.sweet_id,
        s.sweet_name,
        st.basic_quantity,
        CONCAT(
          COALESCE(st.basic_quantity, 0)::numeric::integer,
          ' ',
          COALESCE(s.unit, '')
        ) AS basic_quantity_with_unit,

        COALESCE(latest_order_item.order_unit, s.unit) AS unit,

        s.price,

        st.transaction_type,
        st.quantity,

        st.reference_id,
        st.notes,

        TO_CHAR(
          st.cr_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS cr_on,

        st.up_on

      FROM ${transactionTable} st

      LEFT JOIN ${sweetTable} s
        ON s.row_id = st.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = st.counter_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = c.shop_id

      LEFT JOIN LATERAL (
        SELECT
          oi.order_unit
        FROM ${orderItemTable} oi
        WHERE oi.sweet_id = st.sweet_id
          AND oi.counter_id = st.counter_id
          AND oi.order_unit IS NOT NULL
          AND TRIM(oi.order_unit) <> ''
        ORDER BY oi.cr_on DESC
        LIMIT 1
      ) latest_order_item
        ON TRUE

      ${whereClause}

      ORDER BY
        st.cr_on DESC
    `);

    const stockHistory =
      result.status === 0 && Array.isArray(result.data) ? result.data : [];

    // ==============================
    // NO DATA
    // ==============================

    if (stockHistory.length === 0) {
      return libFunc.sendResponse(res, {
        status: 0,
        msg: "No stock history found",
        data: [],
      });
    }

    // ==============================
    // SUCCESS
    // ==============================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Stock history fetched successfully",
      data: stockHistory,
    });
  } catch (error) {
    console.log("getStockHistory error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// {
//   "counter_id": "counter_123",
//   "sweet_id": "sweet_1",
//   "transaction_type": "IN",
//   "from_date": "2026-03-01",
//   "to_date": "2026-03-21"
// }

async function getInventory(req, res) {
  try {
    const inventoryTable = schema + ".inventory";
    const sweetTable = schema + ".sweets";
    const counterTable = schema + ".counters";
    const shopTable = schema + ".shops";
    const orderItemTable = schema + ".order_items";

    const user = req.data;

    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let whereConditions = ["i.quantity::NUMERIC > 0"];

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID is required",
        });
      }

      whereConditions.push(
        `c.shop_id = '${user.shopId.trim().replaceAll("'", "`")}'`,
      );
    }

    if (user.user_role === "COUNTER_USER") {
      if (!user.counterId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Counter ID is required",
        });
      }

      whereConditions.push(
        `i.counter_id = '${user.counterId.trim().replaceAll("'", "`")}'`,
      );
    }

    const whereClause = `WHERE ${whereConditions.join(" AND ")}`;

    const result = await db_query.customQuery(`
      SELECT
        i.row_id AS inventory_id,
        i.counter_id,
        c.counter_name,
        c.location,
        c.shop_id,
        sh.shop_name,
        i.sweet_id,
        s.sweet_name,
        CONCAT(
          COALESCE(i.basic_quantity, 0)::numeric::integer,
          ' ',
          COALESCE(s.unit, '')
        ) AS basic_quantity_with_unit,

        /* Counter ne jis unit me order/request kiya tha */
        COALESCE(latest_order_item.order_unit, s.unit) AS unit,

        s.price,
        s.image_url,
        i.quantity,
        i.min_stock,
        i.max_stock,
        i.expiry_date,

        CASE
          WHEN i.quantity::NUMERIC <= i.min_stock
          THEN true
          ELSE false
        END AS low_stock,

        CASE
          WHEN i.max_stock > 0
            AND i.quantity::NUMERIC >= i.max_stock
          THEN true
          ELSE false
        END AS max_stock_reached,

        CASE
          WHEN i.expiry_date < CURRENT_DATE
          THEN true
          ELSE false
        END AS is_expired,

        i.cr_on,
        i.up_on

      FROM ${inventoryTable} i

      LEFT JOIN ${sweetTable} s
        ON s.row_id = i.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = i.counter_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = c.shop_id

      LEFT JOIN LATERAL (
        SELECT
          oi.order_unit
        FROM ${orderItemTable} oi
        WHERE oi.sweet_id = i.sweet_id
          AND oi.counter_id = i.counter_id
          AND oi.order_unit IS NOT NULL
          AND TRIM(oi.order_unit) <> ''
        ORDER BY oi.cr_on DESC
        LIMIT 1
      ) latest_order_item
        ON TRUE

      ${whereClause}

      ORDER BY i.cr_on DESC
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Inventory fetched successfully",
      data: result.data,
    });
  } catch (error) {
    console.log("getInventory error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
    });
  }
}

async function getInventoryAlerts(req, res) {
  try {
    const inventoryTable = schema + ".inventory";
    const sweetTable = schema + ".sweets";

    const lowStockLimit = 10; // you can change

    const data = await db_query.customQuery(`
      SELECT 
        i.row_id,
        i.quantity,
        i.expiry_date,
        s.sweet_name,
        s.unit

      FROM ${inventoryTable} i
      LEFT JOIN ${sweetTable} s 
        ON s.row_id = i.sweet_id

      WHERE 
        i.quantity <= ${lowStockLimit}
        OR i.expiry_date <= CURRENT_DATE + INTERVAL '2 days'

      ORDER BY i.quantity ASC
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Inventory alerts fetched",
      data: data.data,
    });
  } catch (error) {
    console.log("getInventoryAlerts error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createCounterRequest(req, res) {
  try {
    console.log("========== createCounterRequest START ==========");

    const table = schema + ".counter_requests";
    const counterTable = schema + ".counters";
    const mappingTable = schema + ".counter_sweets";
    const sweetTable = schema + ".sweets";

    const { items } = req.data || {};
    const user = req.data;

    console.log("User:", user);
    console.log("Items:", items);

    // =====================================
    // Role validation
    // =====================================
    if (user.user_role !== "COUNTER_USER") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only counter user can create request",
      });
    }

    // =====================================
    // Counter ID from token
    // =====================================
    const finalCounterId = user.counterId;

    if (!finalCounterId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Counter ID not found in token",
      });
    }

    console.log("Counter ID:", finalCounterId);

    // =====================================
    // Basic validation
    // =====================================
    if (!Array.isArray(items) || items.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Items are required",
      });
    }

    // =====================================
    // Check Counter
    // =====================================
    const counterCheck = await db_query.customQuery(`
      SELECT
        row_id,
        shop_id,
        counter_name
      FROM ${counterTable}
      WHERE row_id = '${finalCounterId}'
    `);

    if (!counterCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid counter",
      });
    }

    const counterShopId = counterCheck.data[0].shop_id;

    console.log("Counter Shop ID:", counterShopId);

    // =====================================
    // BEGIN TRANSACTION
    // =====================================
    await connect_db.query("BEGIN");

    let isRequestCreated = false;
    let createdItems = [];
    let skippedItems = [];

    // =====================================
    // Process Items
    // =====================================
    for (const item of items) {
      console.log("--------------------------------");
      console.log("Processing item:", item);

      const { sweet_id, quantity, request_unit } = item;

      // =====================================
      // Item validation
      // =====================================
      if (
        !sweet_id ||
        quantity === undefined ||
        quantity === null ||
        Number(quantity) <= 0 ||
        !request_unit
      ) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Sweet, quantity and unit are required",
        });
      }

      const sweetId = sweet_id.trim();
      const requestQuantity = Number(quantity);
      const requestUnit = String(request_unit).trim().toUpperCase();

      console.log("Sweet ID:", sweetId);
      console.log("Request Quantity:", requestQuantity);
      console.log("Request Unit:", requestUnit);

      // =====================================
      // Check Sweet
      // =====================================
      const sweetCheck = await db_query.customQuery(`
        SELECT
          row_id,
          sweet_name,
          unit,
          bulk_unit,
          bulk_conversion,
          is_active
        FROM ${sweetTable}
        WHERE row_id = '${sweetId}'
        AND is_active = true
      `);

      if (!sweetCheck.data?.length) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Invalid or inactive sweet: ${sweetId}`,
        });
      }

      const sweetData = sweetCheck.data[0];

      console.log("Sweet Data:", sweetData);

      // =====================================
      // Unit / Conversion
      // =====================================

      const basicUnit = String(sweetData.unit || "")
        .trim()
        .toUpperCase();

      const bulkUnit = String(sweetData.bulk_unit || "")
        .trim()
        .toUpperCase();

      const bulkConversion = Number(sweetData.bulk_conversion) || 0;

      let basicQuantity = requestQuantity;

      // -------------------------------------
      // BASIC UNIT
      // -------------------------------------
      if (requestUnit === basicUnit) {
        basicQuantity = requestQuantity;

        console.log(`Basic unit selected: ${requestQuantity} ${requestUnit}`);
      }

      // -------------------------------------
      // BULK UNIT
      // -------------------------------------
      else if (bulkUnit && requestUnit === bulkUnit) {
        if (bulkConversion <= 0) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: `Bulk conversion is not configured for ${sweetData.sweet_name}`,
          });
        }

        basicQuantity = requestQuantity * bulkConversion;

        console.log(
          `Bulk conversion: ${requestQuantity} ${requestUnit} × ${bulkConversion} ${basicUnit} = ${basicQuantity} ${basicUnit}`,
        );
      }

      // -------------------------------------
      // INVALID UNIT
      // -------------------------------------
      else {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Invalid unit "${requestUnit}" for ${sweetData.sweet_name}. Allowed units: ${basicUnit}${
            bulkUnit ? `, ${bulkUnit}` : ""
          }`,
        });
      }

      // =====================================
      // IMPORTANT:
      // Check Sweet assigned to this Counter
      // =====================================
      const mappingCheck = await db_query.customQuery(`
        SELECT
          row_id,
          shop_id,
          counter_id,
          sweet_id,
          is_active
        FROM ${mappingTable}
        WHERE counter_id = '${finalCounterId}'
        AND sweet_id = '${sweetId}'
        AND is_active = true
      `);

      if (!mappingCheck.data?.length) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Sweet "${sweetData.sweet_name}" is not assigned to this counter`,
        });
      }

      // =====================================
      // Optional safety:
      // Mapping shop must match counter shop
      // =====================================
      const mappingShopId = mappingCheck.data[0].shop_id;

      if (mappingShopId && counterShopId && mappingShopId !== counterShopId) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Sweet assignment does not belong to this shop",
        });
      }

      // =====================================
      // Duplicate Pending Request Check
      // =====================================
      const existing = await db_query.customQuery(`
        SELECT
          row_id,
          quantity,
          request_unit,
          basic_quantity
        FROM ${table}
        WHERE counter_id = '${finalCounterId}'
        AND sweet_id = '${sweetId}'
        AND status = 'PENDING'
      `);

      if (existing.data?.length > 0) {
        console.log("Pending request already exists:", sweetId);

        skippedItems.push({
          sweet_id: sweetId,
          reason: "Already requested",
        });

        continue;
      }

      // =====================================
      // Insert Counter Request
      // =====================================
      await db_query.addData(
        table,
        {
          row_id: libFunc.randomid(),
          counter_id: finalCounterId,
          sweet_id: sweetId,

          // Original requested quantity
          quantity: requestQuantity,

          // Selected unit by counter user
          request_unit: requestUnit,

          // Converted quantity in basic unit
          basic_quantity: basicQuantity,

          status: "PENDING",
        },
        null,
        "Counter Request",
      );

      createdItems.push({
        sweet_id: sweetId,
        quantity: requestQuantity,
        request_unit: requestUnit,
        basic_quantity: basicQuantity,
        basic_unit: basicUnit,
      });

      isRequestCreated = true;

      console.log("Counter request created:", {
        sweet_id: sweetId,
        quantity: requestQuantity,
        request_unit: requestUnit,
        basic_quantity: basicQuantity,
        basic_unit: basicUnit,
      });
    }

    // =====================================
    // COMMIT
    // =====================================
    await connect_db.query("COMMIT");

    console.log("Transaction COMMIT");

    // =====================================
    // Notification
    // =====================================
    if (isRequestCreated) {
      const shopAdmin = await db_query.customQuery(`
        SELECT
          row_id
        FROM ${schema}.users
        WHERE role = 'SHOP_ADMIN'
        AND shop_id = '${counterShopId}'
      `);

      if (shopAdmin.data?.length > 0) {
        await createNotification({
          user_id: shopAdmin.data[0].row_id,
          title: "New Counter Request",
          message: `${createdItems.length} item(s) requested from counter`,
          type: "REQUEST",
          reference_id: finalCounterId,
        });

        console.log("Notification created");
      } else {
        console.log("Shop Admin not found");
      }
    }

    // =====================================
    // Final Response
    // =====================================
    console.log("Created Items:", createdItems);
    console.log("Skipped Items:", skippedItems);

    // Some items created + some already pending
    if (createdItems.length > 0 && skippedItems.length > 0) {
      return libFunc.sendResponse(res, {
        status: 0,
        msg: `${createdItems.length} request(s) created successfully, ${skippedItems.length} already pending`,
        data: {
          counter_id: finalCounterId,
          created_items: createdItems,
          skipped_items: skippedItems,
        },
      });
    }

    // All items already pending
    if (createdItems.length === 0 && skippedItems.length > 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "All selected sweets already have pending requests",
        data: {
          counter_id: finalCounterId,
          created_items: [],
          skipped_items: skippedItems,
        },
      });
    }

    // All items created
    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Request sent to shop admin",
      data: {
        counter_id: finalCounterId,
        created_items: createdItems,
        skipped_items: [],
      },
    });
  } catch (error) {
    console.log("createCounterRequest error:", error);
    console.log("Error message:", error.message);

    try {
      await connect_db.query("ROLLBACK");
    } catch (rollbackError) {
      console.log("Rollback error:", rollbackError);
    }

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function createFinalOrder(req, res) {
//   try {
//     const user = req.data;

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const supplierTable = schema + ".suppliers";
//     const sweetTable = schema + ".sweets";

//     const { supplier_id, request_ids, shop_id } = req.data || {};

//     console.log("createFinalOrder request:", req.data);

//     // =====================================
//     // ROLE VALIDATION
//     // =====================================

//     if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     // =====================================
//     // SHOP VALIDATION
//     // =====================================

//     let finalShopId;

//     if (user.user_role === "SHOP_ADMIN") {
//       if (!user.shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Shop ID not found in token",
//         });
//       }

//       finalShopId = user.shopId;
//     }

//     if (user.user_role === "ADMIN") {
//       if (!shop_id) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "shop_id is required",
//         });
//       }

//       finalShopId = shop_id.trim();
//     }

//     // =====================================
//     // BASIC VALIDATION
//     // =====================================

//     if (!supplier_id) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "supplier_id is required",
//       });
//     }

//     if (!Array.isArray(request_ids) || request_ids.length === 0) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "request_ids are required",
//       });
//     }

//     const supplierId = supplier_id.trim();

//     // =====================================
//     // UNIQUE REQUEST IDS
//     // =====================================

//     const uniqueRequestIds = [
//       ...new Set(request_ids.filter(Boolean).map((id) => id.trim())),
//     ];

//     if (uniqueRequestIds.length === 0) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Valid request_ids are required",
//       });
//     }

//     const requestIdsSql = uniqueRequestIds
//       .map((id) => `'${id.replaceAll("'", "`")}'`)
//       .join(",");

//     // =====================================
//     // BEGIN TRANSACTION
//     // =====================================

//     await connect_db.query("BEGIN");

//     // =====================================
//     // SUPPLIER VALIDATION
//     // =====================================

//     const supplierCheck = await db_query.customQuery(`
//       SELECT
//         row_id,
//         supplier_name
//       FROM ${supplierTable}
//       WHERE row_id = '${supplierId.replaceAll("'", "`")}'
//     `);

//     if (!supplierCheck.data?.length) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Invalid supplier",
//       });
//     }

//     // =====================================
//     // FETCH REQUESTS
//     // =====================================

//     const requests = await db_query.customQuery(`
//       SELECT
//         r.row_id,
//         r.counter_id,
//         r.sweet_id,
//         r.quantity,
//         r.status,

//         c.shop_id,
//         c.counter_name,

//         s.sweet_name,
//         s.supplier_id AS sweet_supplier_id

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       WHERE r.row_id IN (${requestIdsSql})
//       AND r.status = 'PENDING'
//     `);

//     // =====================================
//     // REQUEST VALIDATION
//     // =====================================

//     if (!requests.data || requests.data.length === 0) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "No valid pending requests found",
//       });
//     }

//     if (requests.data.length !== uniqueRequestIds.length) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Some request_ids are invalid or already processed",
//       });
//     }

//     // =====================================
//     // SHOP + SUPPLIER VALIDATION
//     // =====================================

//     for (const request of requests.data) {
//       // -------------------------------------
//       // Shop validation
//       // -------------------------------------

//       if (request.shop_id !== finalShopId) {
//         await connect_db.query("ROLLBACK");

//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "All requests must belong to your shop",
//         });
//       }

//       // -------------------------------------
//       // Supplier validation
//       // -------------------------------------

//       if (request.sweet_supplier_id !== supplierId) {
//         await connect_db.query("ROLLBACK");

//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: `Sweet "${request.sweet_name}" does not belong to selected supplier`,
//         });
//       }

//       // -------------------------------------
//       // Quantity validation
//       // -------------------------------------

//       if (
//         request.quantity === null ||
//         request.quantity === undefined ||
//         Number(request.quantity) <= 0
//       ) {
//         await connect_db.query("ROLLBACK");

//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: `Invalid quantity for sweet "${request.sweet_name}"`,
//         });
//       }
//     }

//     // =====================================
//     // CREATE NORMAL ORDER
//     // =====================================

//     const orderRowId = libFunc.randomid();

//     await db_query.addData(
//       orderTable,
//       {
//         row_id: orderRowId,

//         shop_id: finalShopId,

//         supplier_id: supplierId,

//         order_status: "PENDING",

//         // ================================
//         // REORDER FIELDS
//         // ================================

//         order_type: "NORMAL",

//         // parent_order_id intentionally omitted
//         // because this is a root/original order

//         resolution_status: "OPEN",
//       },
//       null,
//       "Order",
//     );

//     // =====================================
//     // CREATE ORDER ITEMS
//     //
//     // ONE REQUEST = ONE ORDER ITEM
//     // =====================================

//     for (const request of requests.data) {
//       await db_query.addData(
//         itemTable,
//         {
//           row_id: libFunc.randomid(),

//           order_id: orderRowId,

//           // Exact counter request reference
//           request_id: request.row_id,

//           sweet_id: request.sweet_id,

//           // Counter remains attached to item
//           counter_id: request.counter_id,

//           // Original requested quantity
//           quantity: Number(request.quantity),

//           // Supplier has not processed yet
//           item_status: "PENDING",

//           // Supplier supplied quantity
//           supplied_quantity: 0,

//           // ================================
//           // REORDER FIELDS
//           // ================================

//           // parent_order_item_id intentionally omitted
//           // because this is a root/original item

//           // Nothing cancelled initially
//           cancelled_quantity: 0,

//           // No reorder/cancel action yet
//           remaining_action: "PENDING",

//           // remaining_action_on intentionally omitted
//         },
//         null,
//         "Order Item",
//       );
//     }

//     // =====================================
//     // UPDATE REQUEST STATUS
//     // =====================================

//     await db_query.customQuery(`
//       UPDATE ${requestTable}
//       SET
//         status = 'APPROVED',
//         up_on = now()
//       WHERE row_id IN (${requestIdsSql})
//     `);

//     // =====================================
//     // COMMIT
//     // =====================================

//     await connect_db.query("COMMIT");

//     // =====================================
//     // NOTIFY SUPPLIER
//     // =====================================

//     const supplierUsers = await db_query.customQuery(`
//       SELECT
//         row_id
//       FROM ${schema}.users
//       WHERE supplier_id = '${supplierId.replaceAll("'", "`")}'
//     `);

//     if (supplierUsers.data?.length) {
//       for (const supplierUser of supplierUsers.data) {
//         await createNotification({
//           user_id: supplierUser.row_id,

//           title: "New Order Received",

//           message: `New order created with ${requests.data.length} item(s)`,

//           type: "ORDER",

//           reference_id: orderRowId,
//         });
//       }
//     }

//     // =====================================
//     // NOTIFY COUNTER USERS
//     // =====================================

//     const counterUsers = await db_query.customQuery(`
//       SELECT
//         u.row_id
//       FROM ${requestTable} r

//       LEFT JOIN ${schema}.users u
//         ON u.counter_id = r.counter_id

//       WHERE r.row_id IN (${requestIdsSql})
//     `);

//     if (counterUsers.data?.length) {
//       const uniqueUsers = [...new Set(counterUsers.data.map((u) => u.row_id))];

//       for (const userId of uniqueUsers) {
//         await createNotification({
//           user_id: userId,

//           title: "Request Approved",

//           message: `${uniqueRequestIds.length} request(s) approved`,

//           type: "REQUEST",

//           reference_id: orderRowId,
//         });
//       }
//     }

//     // =====================================
//     // FINAL RESPONSE
//     // =====================================

//     return libFunc.sendResponse(res, {
//       status: 0,

//       msg: "Final order created successfully",

//       data: {
//         order_id: orderRowId,

//         shop_id: finalShopId,

//         supplier_id: supplierId,

//         order_type: "NORMAL",

//         parent_order_id: null,

//         resolution_status: "OPEN",

//         request_count: uniqueRequestIds.length,

//         item_count: requests.data.length,
//       },
//     });
//   } catch (error) {
//     console.log("createFinalOrder ERROR:", error);

//     try {
//       await connect_db.query("ROLLBACK");
//     } catch (e) {
//       console.log("Rollback error:", e);
//     }

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function createFinalOrder(req, res) {
  try {
    const user = req.data;

    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const requestTable = schema + ".counter_requests";
    const counterTable = schema + ".counters";
    const supplierTable = schema + ".suppliers";
    const sweetTable = schema + ".sweets";

    // =====================================================
    // FRONTEND WILL SEND ONLY:
    // request_ids
    // shop_id -> only required for ADMIN
    //
    // supplier_id IS NO LONGER REQUIRED FROM FRONTEND
    // =====================================================

    const { request_ids, shop_id } = req.data || {};

    console.log("========================================");
    console.log("createFinalOrder request:", req.data);
    console.log("========================================");

    // =====================================================
    // ROLE VALIDATION
    // =====================================================

    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================================
    // SHOP VALIDATION
    // =====================================================

    let finalShopId;

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      finalShopId = user.shopId;
    }

    if (user.user_role === "ADMIN") {
      if (!shop_id) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "shop_id is required",
        });
      }

      finalShopId = shop_id.trim();
    }

    // =====================================================
    // BASIC VALIDATION
    // =====================================================

    if (!Array.isArray(request_ids) || request_ids.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "request_ids are required",
      });
    }

    // =====================================================
    // UNIQUE REQUEST IDS
    // =====================================================

    const uniqueRequestIds = [
      ...new Set(
        request_ids
          .filter(Boolean)
          .map((id) => String(id).trim())
          .filter(Boolean),
      ),
    ];

    if (uniqueRequestIds.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Valid request_ids are required",
      });
    }

    const requestIdsSql = uniqueRequestIds
      .map((id) => `'${id.replaceAll("'", "''")}'`)
      .join(",");

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================

    await connect_db.query("BEGIN");

    // =====================================================
    // FETCH REQUESTS
    //
    // IMPORTANT:
    // Supplier is taken from sweets.supplier_id
    // NOT from frontend
    // =====================================================

    const requests = await db_query.customQuery(`
      SELECT
        r.row_id,
        r.counter_id,
        r.sweet_id,
        r.quantity,

        /* NEW */
        r.request_unit,
        r.basic_quantity,

        r.status,

        c.shop_id,
        c.counter_name,

        s.sweet_name,
        s.supplier_id AS sweet_supplier_id,

        sp.supplier_name

      FROM ${requestTable} r

      LEFT JOIN ${counterTable} c
        ON c.row_id = r.counter_id

      LEFT JOIN ${sweetTable} s
        ON s.row_id = r.sweet_id

      LEFT JOIN ${supplierTable} sp
        ON sp.row_id = s.supplier_id

      WHERE r.row_id IN (${requestIdsSql})
      AND r.status = 'PENDING'
    `);

    // =====================================================
    // REQUEST VALIDATION
    // =====================================================

    if (!requests.data || requests.data.length === 0) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "No valid pending requests found",
      });
    }

    if (requests.data.length !== uniqueRequestIds.length) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Some request_ids are invalid or already processed",
      });
    }

    // =====================================================
    // VALIDATE SHOP + SUPPLIER + QUANTITY
    // =====================================================

    for (const request of requests.data) {
      // ---------------------------------------------------
      // SHOP VALIDATION
      // ---------------------------------------------------

      if (request.shop_id !== finalShopId) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "All requests must belong to your shop",
        });
      }

      // ---------------------------------------------------
      // SUPPLIER VALIDATION
      //
      // Sweet MUST have supplier_id
      // ---------------------------------------------------

      if (!request.sweet_supplier_id) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Supplier is not assigned to sweet "${request.sweet_name}"`,
        });
      }

      // ---------------------------------------------------
      // SUPPLIER MUST EXIST
      // ---------------------------------------------------

      if (!request.supplier_name) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Invalid supplier for sweet "${request.sweet_name}"`,
        });
      }

      // ---------------------------------------------------
      // QUANTITY VALIDATION
      // ---------------------------------------------------

      if (
        request.quantity === null ||
        request.quantity === undefined ||
        Number(request.quantity) <= 0
      ) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Invalid quantity for sweet "${request.sweet_name}"`,
        });
      }
    }

    // =====================================================
    // GROUP REQUESTS BY SUPPLIER
    // =====================================================

    const supplierGroups = {};

    for (const request of requests.data) {
      const supplierId = request.sweet_supplier_id;

      if (!supplierGroups[supplierId]) {
        supplierGroups[supplierId] = [];
      }

      supplierGroups[supplierId].push(request);
    }

    console.log("========================================");
    console.log(
      "Supplier Groups:",
      Object.keys(supplierGroups).map((supplierId) => ({
        supplier_id: supplierId,
        request_count: supplierGroups[supplierId].length,
      })),
    );
    console.log("========================================");

    // =====================================================
    // CREATE SUPPLIER-WISE ORDERS
    // =====================================================

    const createdOrders = [];

    for (const supplierId of Object.keys(supplierGroups)) {
      const supplierRequests = supplierGroups[supplierId];

      // ---------------------------------------------------
      // VALIDATE SUPPLIER
      // ---------------------------------------------------

      const supplierCheck = await db_query.customQuery(`
        SELECT
          row_id,
          supplier_name
        FROM ${supplierTable}
        WHERE row_id = '${supplierId.replaceAll("'", "''")}'
      `);

      if (!supplierCheck.data?.length) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Invalid supplier assigned to one or more sweets",
        });
      }

      const supplierName = supplierCheck.data[0].supplier_name;

      // ---------------------------------------------------
      // CREATE ORDER
      // ---------------------------------------------------

      const orderRowId = libFunc.randomid();

      await db_query.addData(
        orderTable,
        {
          row_id: orderRowId,

          shop_id: finalShopId,

          // IMPORTANT:
          // Supplier automatically comes from sweet.supplier_id
          supplier_id: supplierId,

          order_status: "PENDING",

          order_type: "NORMAL",

          // Root/original order
          // parent_order_id: null,

          resolution_status: "OPEN",
        },
        null,
        "Order",
      );

      console.log("Created Order:", {
        order_id: orderRowId,
        supplier_id: supplierId,
        supplier_name: supplierName,
        item_count: supplierRequests.length,
      });

      // ---------------------------------------------------
      // CREATE ORDER ITEMS
      // ---------------------------------------------------

      for (const request of supplierRequests) {
        await db_query.addData(
          itemTable,
          {
            row_id: libFunc.randomid(),

            order_id: orderRowId,

            // Exact counter request reference
            request_id: request.row_id,

            sweet_id: request.sweet_id,

            // Counter remains attached to item
            counter_id: request.counter_id,

            // Original requested quantity
            quantity: Number(request.quantity),

            // NEW: Requested unit
            order_unit: request.request_unit,

            // NEW: Converted basic quantity
            basic_quantity: Number(request.basic_quantity),

            // Supplier has not processed yet
            item_status: "PENDING",

            // Supplier supplied quantity
            supplied_quantity: 0,

            // Root/original item
            // parent_order_item_id: null,

            // Nothing cancelled initially
            cancelled_quantity: 0,

            // No reorder/cancel action yet
            remaining_action: "PENDING",

            // Unit
            // unit: null,
          },
          null,
          "Order Item",
        );
      }

      // ---------------------------------------------------
      // SAVE ORDER INFORMATION
      // ---------------------------------------------------

      createdOrders.push({
        order_id: orderRowId,
        supplier_id: supplierId,
        supplier_name: supplierName,
        item_count: supplierRequests.length,
        request_ids: supplierRequests.map((request) => request.row_id),
        items: supplierRequests.map((request) => ({
          sweet_id: request.sweet_id,
          sweet_name: request.sweet_name,

          quantity: Number(request.quantity),

          // NEW
          request_unit: request.request_unit,
          basic_quantity: Number(request.basic_quantity),

          counter_id: request.counter_id,
          counter_name: request.counter_name,
          request_id: request.row_id,
        })),
      });
    }

    // =====================================================
    // UPDATE ALL REQUEST STATUS
    // =====================================================

    await db_query.customQuery(`
      UPDATE ${requestTable}
      SET
        status = 'APPROVED',
        up_on = now()
      WHERE row_id IN (${requestIdsSql})
    `);

    // =====================================================
    // COMMIT
    // =====================================================

    await connect_db.query("COMMIT");

    // =====================================================
    // NOTIFY SUPPLIERS
    // =====================================================

    for (const order of createdOrders) {
      const supplierUsers = await db_query.customQuery(`
        SELECT
          row_id
        FROM ${schema}.users
        WHERE supplier_id = '${order.supplier_id.replaceAll("'", "''")}'
      `);

      if (supplierUsers.data?.length) {
        for (const supplierUser of supplierUsers.data) {
          await createNotification({
            user_id: supplierUser.row_id,

            title: "New Order Received",

            message: `New order created with ${order.item_count} item(s)`,

            type: "ORDER",

            reference_id: order.order_id,
          });
        }
      }
    }

    // =====================================================
    // NOTIFY COUNTER USERS
    // =====================================================

    const counterUsers = await db_query.customQuery(`
      SELECT
        u.row_id
      FROM ${requestTable} r

      LEFT JOIN ${schema}.users u
        ON u.counter_id = r.counter_id

      WHERE r.row_id IN (${requestIdsSql})
    `);

    if (counterUsers.data?.length) {
      const uniqueUsers = [
        ...new Set(counterUsers.data.map((u) => u.row_id).filter(Boolean)),
      ];

      for (const userId of uniqueUsers) {
        await createNotification({
          user_id: userId,

          title: "Request Approved",

          message: `${uniqueRequestIds.length} request(s) approved`,

          type: "REQUEST",

          // Multiple orders can be created.
          // Therefore reference_id is not used for a single order.
          reference_id: null,
        });
      }
    }

    // =====================================================
    // FINAL RESPONSE
    // =====================================================

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Final orders created successfully",

      data: {
        shop_id: finalShopId,

        order_type: "NORMAL",

        total_requests: uniqueRequestIds.length,

        total_orders: createdOrders.length,

        total_items: requests.data.length,

        orders: createdOrders,
      },
    });
  } catch (error) {
    console.log("createFinalOrder ERROR:", error);

    // =====================================================
    // ROLLBACK
    // =====================================================

    try {
      await connect_db.query("ROLLBACK");
    } catch (e) {
      console.log("Rollback error:", e);
    }

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createOrder(req, res) {
  try {
    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";

    const {
      counter_id,
      supplier_id,
      items, // array [{ sweet_id, quantity }]
    } = req.data || {};

    //  Validation
    if (!counter_id || !supplier_id || !items || items.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Counter, Supplier and items required",
      });
    }

    await connect_db.query("BEGIN");

    const orderRowId = libFunc.randomid();

    //  Insert Order
    await db_query.addData(orderTable, {
      row_id: orderRowId,
      counter_id: counter_id.trim(),
      supplier_id: supplier_id.trim(),
      order_status: "PENDING",
    });

    //  Insert Items
    for (let item of items) {
      if (!item.sweet_id || !item.quantity) {
        await connect_db.query("ROLLBACK");
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Invalid item data",
        });
      }

      await db_query.addData(itemTable, {
        row_id: libFunc.randomid(),
        order_id: orderRowId,
        sweet_id: item.sweet_id.trim(),
        quantity: item.quantity,
      });
    }

    await connect_db.query("COMMIT");

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Order created successfully",
      data: {
        order_id: orderRowId,
      },
    });
  } catch (error) {
    console.log("createOrder error:", error);

    try {
      await connect_db.query("ROLLBACK");
    } catch (e) {}

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// {
//   fn: 'common_fn',
//   se: 'cr_ord',
//   data: {
//     counter_id: '1774068978592_lPPR',
//     supplier_id: '1774069330617_59r8',
//     items: [ [Object], [Object] ]
//   }
// }

async function getShopOrders(req, res) {
  try {
    const user = req.data;

    // =====================================
    // ROLE VALIDATION
    // =====================================

    if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = [];

    // =====================================
    // SHOP_ADMIN
    // =====================================

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      conditions.push(`o.shop_id = '${user.shopId}'`);
    }

    // =====================================
    // ADMIN
    // =====================================

    if (user.user_role === "ADMIN") {
      const { shop_id } = req.data || {};

      if (shop_id) {
        conditions.push(`o.shop_id = '${shop_id.trim()}'`);
      }
    }

    const whereCondition =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // =====================================
    // FETCH ORDERS
    // =====================================

    const result = await db_query.customQuery(`
      SELECT

        -- =====================================
        -- ORDER
        -- =====================================

        o.row_id AS order_id,
        o.order_status,
        o.order_date,

        -- NEW
        o.order_type,
        o.parent_order_id,
        o.resolution_status,

        -- =====================================
        -- SUPPLIER
        -- =====================================

        sup.row_id AS supplier_id,
        sup.supplier_name,

        -- =====================================
        -- SHOP
        -- =====================================

        sh.row_id AS shop_id,
        sh.shop_name,

        -- =====================================
        -- ORDER ITEM
        -- =====================================

        oi.row_id AS order_item_id,

        -- Exact counter request
        oi.request_id,

        oi.sweet_id,

        -- Original requested quantity
        oi.quantity,

        -- =====================================
        -- SUPPLIER FULFILLMENT
        -- =====================================

        oi.item_status,

        COALESCE(
          oi.supplied_quantity,
          0
        ) AS supplied_quantity,

        COALESCE(
          oi.cancelled_quantity,
          0
        ) AS cancelled_quantity,

        oi.reject_reason,

        -- =====================================
        -- REORDER INFORMATION
        -- =====================================

        oi.parent_order_item_id,

        oi.remaining_action,

        oi.remaining_action_on,

        -- =====================================
        -- TOTAL QUANTITY SUPPLIED
        -- FROM ALL REORDER CHILD ITEMS
        -- =====================================

        COALESCE(
          (
            SELECT SUM(
              COALESCE(child.supplied_quantity, 0)
            )
            FROM ${schema}.order_items child
            WHERE child.parent_order_item_id = oi.row_id
          ),
          0
        ) AS reorder_supplied_quantity,

        -- =====================================
        -- REMAINING QUANTITY
        -- =====================================

        (
          oi.quantity::numeric

          - COALESCE(
              oi.supplied_quantity,
              0
            )::numeric

          - COALESCE(
              (
                SELECT SUM(
                  COALESCE(child.supplied_quantity, 0)
                )
                FROM ${schema}.order_items child
                WHERE child.parent_order_item_id = oi.row_id
              ),
              0
            )::numeric

          - COALESCE(
              oi.cancelled_quantity,
              0
            )::numeric

        ) AS remaining_quantity,

        -- =====================================
        -- COUNTER
        -- =====================================

        oi.counter_id,
        c.counter_name,
        c.location,

        -- =====================================
        -- SWEET
        -- =====================================

        s.sweet_name,
        oi.order_unit AS unit,

/* ADDITIONAL: BASIC QUANTITY + SWEET UNIT */
CONCAT(
  COALESCE(oi.basic_quantity, 0)::numeric::integer,
  ' ',
  COALESCE(s.unit, '')
) AS basic_quantity_with_unit
        

      FROM ${schema}.orders o

      LEFT JOIN ${schema}.shops sh
        ON sh.row_id = o.shop_id

      LEFT JOIN ${schema}.suppliers sup
        ON sup.row_id = o.supplier_id

      LEFT JOIN ${schema}.order_items oi
        ON oi.order_id = o.row_id

      LEFT JOIN ${schema}.sweets s
        ON s.row_id = oi.sweet_id

      LEFT JOIN ${schema}.counters c
        ON c.row_id = oi.counter_id

      ${whereCondition}

      ORDER BY
        o.order_date DESC,
        oi.cr_on ASC
    `);

    console.log("getShopOrders result:", result);

    // =====================================
    // GROUP ORDER-WISE
    // =====================================

    const ordersMap = {};

    for (const row of result.data || []) {
      // =====================================
      // CREATE ORDER
      // =====================================

      if (!ordersMap[row.order_id]) {
        ordersMap[row.order_id] = {
          order_id: row.order_id,

          order_status: row.order_status,

          order_date: row.order_date,

          // NEW
          order_type: row.order_type || "NORMAL",

          parent_order_id: row.parent_order_id || null,

          resolution_status: row.resolution_status || "OPEN",

          shop_id: row.shop_id,

          shop_name: row.shop_name,

          supplier_id: row.supplier_id,

          supplier_name: row.supplier_name,

          items: [],
        };
      }

      // =====================================
      // ADD ORDER ITEM
      // =====================================

      if (row.order_item_id) {
        const requestedQuantity = Number(row.quantity || 0);

        const suppliedQuantity = Number(row.supplied_quantity || 0);

        const reorderSuppliedQuantity = Number(
          row.reorder_supplied_quantity || 0,
        );

        const cancelledQuantity = Number(row.cancelled_quantity || 0);

        // =====================================
        // FINAL REMAINING
        // =====================================

        const remainingQuantity = Math.max(
          0,
          requestedQuantity -
            suppliedQuantity -
            reorderSuppliedQuantity -
            cancelledQuantity,
        );

        // =====================================
        // ADD ITEM
        // =====================================

        ordersMap[row.order_id].items.push({
          order_item_id: row.order_item_id,

          // Exact counter request
          request_id: row.request_id,

          sweet_id: row.sweet_id,

          sweet_name: row.sweet_name,

          unit: row.unit,

          // =====================================
          // QUANTITY INFORMATION
          // =====================================

          // Original requested quantity
          quantity: requestedQuantity,
          basic_quantity_with_unit: row.basic_quantity_with_unit,

          // Current order supplied quantity
          supplied_quantity: suppliedQuantity,

          // All child/reorder supplied quantity
          reorder_supplied_quantity: reorderSuppliedQuantity,

          // Shop Admin cancelled quantity
          cancelled_quantity: cancelledQuantity,

          // Final remaining
          remaining_quantity: remainingQuantity,

          // =====================================
          // REORDER INFO
          // =====================================

          parent_order_item_id: row.parent_order_item_id || null,

          remaining_action: row.remaining_action || "PENDING",

          remaining_action_on: row.remaining_action_on || null,

          // =====================================
          // COUNTER
          // =====================================

          counter_id: row.counter_id,

          counter_name: row.counter_name,

          location: row.location,

          // =====================================
          // SUPPLIER STATUS
          // =====================================

          item_status: row.item_status || "PENDING",

          reject_reason: row.reject_reason,
        });
      }
    }

    // =====================================
    // UPDATE RESOLUTION STATUS
    // =====================================
    //
    // Important:
    // Parent order RESOLVED only when
    // every original/root item has
    // remaining = 0.
    //
    // =====================================

    for (const order of Object.values(ordersMap)) {
      // Reorder child order ko parent
      // resolution calculation nahi karni.
      //
      // Parent order hi overall request
      // resolution maintain karega.

      if (order.order_type === "REORDER") {
        continue;
      }

      const hasRemaining = order.items.some(
        (item) => Number(item.remaining_quantity) > 0,
      );

      order.resolution_status = hasRemaining ? "OPEN" : "RESOLVED";
    }

    // =====================================
    // FINAL RESPONSE
    // =====================================

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Shop orders fetched successfully",

      data: Object.values(ordersMap),
    });
  } catch (error) {
    console.log("getShopOrders error:", error);

    return libFunc.sendResponse(res, {
      status: 1,

      msg: "Something went wrong",

      error: error.message,
    });
  }
}

// test 3
// async function getCounterRequests(req, res) {
//   try {
//     const user = req.data;

//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";
//     const orderTable = schema + ".orders";

//     let conditions = ["1=1"];

//     // 🟡 COUNTER USER → own requests
//     if (user.user_role === "COUNTER_USER") {
//       conditions.push(`r.counter_id = '${user.counterId}'`);
//     }

//     // 🟠 SHOP ADMIN → all counters of shop
//     if (user.user_role === "SHOP_ADMIN") {
//       conditions.push(`c.shop_id = '${user.shopId}'`);
//     }

//     // 🔴 ADMIN → all requests

//     const whereClause = `WHERE ${conditions.join(" AND ")}`;

//     const result = await db_query.customQuery(`
//       SELECT
//         r.row_id,
//         r.quantity AS requested_quantity,
//         r.status,
//         oi.item_status as supplier_status,

//         COALESCE(
//           SUM(oi.supplied_quantity),
//           0
//         ) AS supplied_quantity,

//         GREATEST(
//           r.quantity - COALESCE(SUM(oi.supplied_quantity), 0),
//           0
//         ) AS pending_quantity,

//         TO_CHAR(r.cr_on, 'YYYY-MM-DD HH24:MI:SS') AS cr_on,

//         c.row_id AS counter_id,
//         c.counter_name,

//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       LEFT JOIN ${orderItemTable} oi
//         ON oi.counter_id = r.counter_id
//         AND oi.sweet_id = r.sweet_id

//       LEFT JOIN ${orderTable} o
//         ON o.row_id = oi.order_id

//       ${whereClause}

//       GROUP BY
//         r.row_id,
//         r.quantity,
//         r.status,
//         oi.item_status,
//         r.cr_on,
//         c.row_id,
//         c.counter_name,
//         s.row_id,
//         s.sweet_name,
//         s.unit

//       ORDER BY r.cr_on DESC
//     `);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Counter requests fetched successfully",
//       data: result.data || [],
//     });
//   } catch (error) {
//     console.log("getCounterRequests error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// async function getCounterRequests(req, res) {
//   try {
//     const user = req.data;

//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";
//     const orderTable = schema + ".orders";

//     let conditions = ["1=1"];

//     // 🟡 COUNTER USER → own requests
//     if (user.user_role === "COUNTER_USER") {
//       conditions.push(`r.counter_id = '${user.counterId}'`);
//     }

//     // 🟠 SHOP ADMIN → all counters of shop
//     if (user.user_role === "SHOP_ADMIN") {
//       conditions.push(`c.shop_id = '${user.shopId}'`);
//     }

//     // 🔴 ADMIN → all requests

//     const whereClause = `WHERE ${conditions.join(" AND ")}`;

//     const result = await db_query.customQuery(`
//       SELECT
//         r.row_id,

//         CONCAT('REQ-', r.id) AS requested_order,

//         -- Counter requested quantity
//         r.quantity AS requested_quantity,

//         r.status as shop_status,

//         -- Supplier item status
//         oi.item_status AS supplier_status,

//         -- Supplier supplied quantity
//         COALESCE(
//           SUM(oi.supplied_quantity),
//           0
//         ) AS supplied_quantity,

//         -- Remaining pending quantity
//         GREATEST(
//           r.quantity - COALESCE(SUM(oi.supplied_quantity), 0),
//           0
//         ) AS pending_quantity,

//         -- Full creation date/time
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         -- 🔹 Group key
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         c.row_id AS counter_id,
//         c.counter_name,

//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       LEFT JOIN ${orderItemTable} oi
//         ON oi.counter_id = r.counter_id
//         AND oi.sweet_id = r.sweet_id

//       LEFT JOIN ${orderTable} o
//         ON o.row_id = oi.order_id

//       ${whereClause}

//       GROUP BY
//         r.row_id,
//         r.quantity,
//         r.status,
//         oi.item_status,
//         r.cr_on,

//         c.row_id,
//         c.counter_name,

//         s.row_id,
//         s.sweet_name,
//         s.unit

//       ORDER BY r.cr_on DESC
//     `);

//     const requests = result.data || [];

//     // 🔹 Group requests according to cr_on
//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,
//           cr_on: groupKey,

//           total_requests: 0,
//           total_requested_quantity: 0,
//           total_supplied_quantity: 0,
//           total_pending_quantity: 0,

//           requests: [],
//         };
//       }

//       // Total request count
//       groupedRequests[groupKey].total_requests += 1;

//       // Total requested
//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0,
//       );

//       // Total supplied
//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.supplied_quantity || 0,
//       );

//       // Total pending
//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.pending_quantity || 0,
//       );

//       // Individual request
//       groupedRequests[groupKey].requests.push(item);
//     });

//     // 🔹 Convert object to array
//     const data = Object.values(groupedRequests);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Counter requests fetched successfully",
//       data,
//     });
//   } catch (error) {
//     console.log("getCounterRequests error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// async function getCounterRequests(req, res) {
//   try {
//     const user = req.data;

//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";

//     let conditions = ["1=1"];

//     // =====================================================
//     // COUNTER USER → OWN REQUESTS
//     // =====================================================

//     if (user.user_role === "COUNTER_USER") {
//       conditions.push(`r.counter_id = '${user.counterId}'`);
//     }

//     // =====================================================
//     // SHOP ADMIN → ALL COUNTERS OF SHOP
//     // =====================================================

//     if (user.user_role === "SHOP_ADMIN") {
//       conditions.push(`c.shop_id = '${user.shopId}'`);
//     }

//     // =====================================================
//     // ADMIN → ALL REQUESTS
//     // =====================================================

//     const whereClause = `
//       WHERE ${conditions.join(" AND ")}
//     `;

//     // =====================================================
//     // FETCH REQUESTS
//     // =====================================================

//     const query = `
//       SELECT
//         r.row_id,

//         CONCAT(
//           'REQ-',
//           r.id
//         ) AS requested_order,

//         -- Counter requested quantity
//         r.quantity AS requested_quantity,

//         -- Counter request status
//         r.status AS shop_status,

//         -- Supplier item status
//         COALESCE(
//           oi.item_status,
//           'PENDING'
//         ) AS supplier_status,

//         -- Supplier supplied quantity
//         COALESCE(
//           oi.supplied_quantity,
//           0
//         ) AS supplied_quantity,

//         -- Remaining pending quantity
//         GREATEST(
//           r.quantity
//           -
//           COALESCE(
//             oi.supplied_quantity,
//             0
//           ),
//           0
//         ) AS pending_quantity,

//         -- Full creation date/time
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         -- Group key
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         -- Counter
//         c.row_id AS counter_id,
//         c.counter_name,

//         -- Sweet
//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       -- IMPORTANT:
//       -- Match order_item with exact counter request.
//       LEFT JOIN ${orderItemTable} oi
//         ON oi.request_id = r.row_id

//       ${whereClause}

//       ORDER BY r.cr_on DESC
//     `;

//     console.log("getCounterRequests query:", query);

//     const result = await db_query.customQuery(query, "Get Counter Requests");

//     console.log("getCounterRequests result:", result);

//     const requests = result.data || [];

//     // =====================================================
//     // GROUP REQUESTS
//     // =====================================================

//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,
//           cr_on: groupKey,

//           total_requests: 0,
//           total_requested_quantity: 0,
//           total_supplied_quantity: 0,
//           total_pending_quantity: 0,

//           requests: [],
//         };
//       }

//       // Request count
//       groupedRequests[groupKey].total_requests += 1;

//       // Requested quantity
//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0,
//       );

//       // Supplied quantity
//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.supplied_quantity || 0,
//       );

//       // Pending quantity
//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.pending_quantity || 0,
//       );

//       // Individual request
//       groupedRequests[groupKey].requests.push(item);
//     });

//     // =====================================================
//     // ARRAY RESPONSE
//     // =====================================================

//     const data = Object.values(groupedRequests);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Counter requests fetched successfully",
//       data,
//     });
//   } catch (error) {
//     console.log("getCounterRequests error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// old
// async function getCounterRequests(req, res) {
//   try {
//     const user = req.data;

//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderTable = schema + ".orders";
//     const orderItemTable = schema + ".order_items";
//     const supplierTable = schema + ".suppliers";
//     const chalanTable = schema + ".chalans";

//     // =====================================================
//     // ROLE CONDITIONS
//     // =====================================================

//     let conditions = ["1=1"];

//     // COUNTER USER → OWN REQUESTS
//     if (user.user_role === "COUNTER_USER") {
//       if (!user.counterId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Counter ID not found",
//         });
//       }

//       conditions.push(`r.counter_id = '${user.counterId}'`);
//     }

//     // SHOP ADMIN → ALL COUNTERS OF SHOP
//     if (user.user_role === "SHOP_ADMIN") {
//       if (!user.shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Shop ID not found",
//         });
//       }

//       conditions.push(`c.shop_id = '${user.shopId}'`);
//     }

//     // ADMIN → ALL REQUESTS

//     const whereClause = `
//       WHERE ${conditions.join(" AND ")}
//     `;

//     // =====================================================
//     // MAIN QUERY
//     // =====================================================

//     const query = `
//       SELECT

//         /* =================================================
//            REQUEST DETAILS
//         ================================================= */

//         r.row_id,

//         CONCAT(
//           'REQ-',
//           r.id
//         ) AS requested_order,

//         r.quantity::numeric AS requested_quantity,

//         r.status AS shop_status,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         /* =================================================
//            COUNTER
//         ================================================= */

//         c.row_id AS counter_id,

//         c.counter_name,

//         /* =================================================
//            SWEET
//         ================================================= */

//         s.row_id AS sweet_id,

//         s.sweet_name,

//         s.unit,

//         /* =================================================
//            ORDER DETAILS
//         ================================================= */

//         oi.order_id,

//         CASE
//           WHEN o.id IS NOT NULL
//           THEN CONCAT('ORD-', o.id)
//           ELSE NULL
//         END AS order_number,

//         o.order_type,

//         o.parent_order_id,

//         o.order_status,

//         o.resolution_status,

//         /* =================================================
//            SUPPLIER
//         ================================================= */

//         sup.row_id AS supplier_id,

//         sup.supplier_name,

//         /* =================================================
//            CURRENT ORDER ITEM STATUS
//         ================================================= */

//         COALESCE(
//           oi.item_status,
//           'PENDING'
//         ) AS supplier_status,

//         COALESCE(
//           oi.supplied_quantity,
//           0
//         )::numeric AS supplied_quantity,

//         /* =================================================
//            CANCELLED QUANTITY
//         ================================================= */

//         COALESCE(
//           oi.cancelled_quantity,
//           0
//         )::numeric AS cancelled_quantity,

//         /* =================================================
//            REORDER SUPPLIED QUANTITY

//            Original item ke against jitne bhi
//            reorder items hain unka total
//         ================================================= */

//         COALESCE(
//           (
//             SELECT SUM(
//               COALESCE(
//                 child.supplied_quantity,
//                 0
//               )::numeric
//             )
//             FROM ${orderItemTable} child
//             WHERE child.parent_order_item_id = oi.row_id
//           ),
//           0
//         )::numeric AS reorder_supplied_quantity,

//         /* =================================================
//            TOTAL SUPPLIED

//            Original supplied
//            +
//            Reorder supplied
//         ================================================= */

//         (
//           COALESCE(
//             oi.supplied_quantity,
//             0
//           )::numeric

//           +

//           COALESCE(
//             (
//               SELECT SUM(
//                 COALESCE(
//                   child.supplied_quantity,
//                   0
//                 )::numeric
//               )
//               FROM ${orderItemTable} child
//               WHERE child.parent_order_item_id = oi.row_id
//             ),
//             0
//           )::numeric
//         ) AS total_supplied_quantity,

//         /* =================================================
//            REMAINING QUANTITY

//            Requested
//            - Original supplied
//            - Reorder supplied
//            - Cancelled
//         ================================================= */

//         GREATEST(

//           r.quantity::numeric

//           -

//           COALESCE(
//             oi.supplied_quantity,
//             0
//           )::numeric

//           -

//           COALESCE(
//             (
//               SELECT SUM(
//                 COALESCE(
//                   child.supplied_quantity,
//                   0
//                 )::numeric
//               )
//               FROM ${orderItemTable} child
//               WHERE child.parent_order_item_id = oi.row_id
//             ),
//             0
//           )::numeric

//           -

//           COALESCE(
//             oi.cancelled_quantity,
//             0
//           )::numeric,

//           0

//         ) AS remaining_quantity,

//         /* =================================================
//            REMAINING ACTION
//         ================================================= */

//         COALESCE(
//           oi.remaining_action,
//           'PENDING'
//         ) AS remaining_action,

//         TO_CHAR(
//           oi.remaining_action_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS remaining_action_on,

//         /* =================================================
//            CURRENT ORDER CHALLAN
//         ================================================= */

//         ch.row_id AS chalan_id,

//         CASE
//           WHEN ch.row_id IS NOT NULL
//           THEN TRUE
//           ELSE FALSE
//         END AS challan_created,

//         COALESCE(
//           ch.is_verified,
//           FALSE
//         ) AS challan_verified,

//         CASE

//           WHEN ch.row_id IS NULL
//             THEN 'NOT_CREATED'

//           WHEN ch.is_verified = TRUE
//             THEN 'VERIFIED'

//           ELSE 'PENDING_VERIFICATION'

//         END AS challan_status,

//         TO_CHAR(
//           ch.dispatch_date,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS dispatch_date,

//         /* =================================================
//            REORDER ORDERS

//            Original/root item ke against
//            saare reorder orders
//         ================================================= */

//         COALESCE(

//           (
//             SELECT json_agg(

//               json_build_object(

//                 'order_id',
//                 child_order.row_id,

//                 'order_number',
//                 CONCAT(
//                   'ORD-',
//                   child_order.id
//                 ),

//                 'order_type',
//                 child_order.order_type,

//                 'parent_order_id',
//                 child_order.parent_order_id,

//                 'order_status',
//                 child_order.order_status,

//                 'resolution_status',
//                 child_order.resolution_status,

//                 'requested_quantity',
//                 child_item.quantity::numeric,

//                 'supplied_quantity',
//                 COALESCE(
//                   child_item.supplied_quantity,
//                   0
//                 )::numeric,

//                 'cancelled_quantity',
//                 COALESCE(
//                   child_item.cancelled_quantity,
//                   0
//                 )::numeric,

//                 'remaining_quantity',

//                 GREATEST(

//                   child_item.quantity::numeric

//                   -

//                   COALESCE(
//                     child_item.supplied_quantity,
//                     0
//                   )::numeric

//                   -

//                   COALESCE(
//                     child_item.cancelled_quantity,
//                     0
//                   )::numeric,

//                   0

//                 ),

//                 'item_status',
//                 COALESCE(
//                   child_item.item_status,
//                   'PENDING'
//                 ),

//                 'remaining_action',
//                 COALESCE(
//                   child_item.remaining_action,
//                   'PENDING'
//                 ),

//                 'chalan_id',
//                 child_ch.row_id,

//                 'challan_status',

//                 CASE

//                   WHEN child_ch.row_id IS NULL
//                     THEN 'NOT_CREATED'

//                   WHEN child_ch.is_verified = TRUE
//                     THEN 'VERIFIED'

//                   ELSE 'PENDING_VERIFICATION'

//                 END,

//                 'dispatch_date',
//                 TO_CHAR(
//                   child_ch.dispatch_date,
//                   'YYYY-MM-DD HH24:MI:SS'
//                 ),

//                 'created_at',
//                 TO_CHAR(
//                   child_order.cr_on,
//                   'YYYY-MM-DD HH24:MI:SS'
//                 )

//               )

//               ORDER BY child_order.cr_on DESC

//             )

//             FROM ${orderItemTable} child_item

//             INNER JOIN ${orderTable} child_order

//               ON child_order.row_id =
//                  child_item.order_id

//             LEFT JOIN LATERAL (

//               SELECT

//                 ch2.row_id,

//                 ch2.is_verified,

//                 ch2.dispatch_date

//               FROM ${chalanTable} ch2

//               WHERE ch2.order_id =
//                     child_order.row_id

//               ORDER BY ch2.cr_on DESC

//               LIMIT 1

//             ) child_ch ON TRUE

//             WHERE child_item.parent_order_item_id =
//                   oi.row_id

//           ),

//           '[]'::json

//         ) AS reorder_orders,

//         /* =================================================
//            ORDER DATES
//         ================================================= */

//         TO_CHAR(
//           o.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS order_created_at,

//         TO_CHAR(
//           o.up_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS order_updated_at

//       /* ===================================================
//          TABLES
//       =================================================== */

//       FROM ${requestTable} r

//       /* COUNTER */

//       LEFT JOIN ${counterTable} c

//         ON c.row_id =
//            r.counter_id

//       /* SWEET */

//       LEFT JOIN ${sweetTable} s

//         ON s.row_id =
//            r.sweet_id

//       /* ===================================================
//          IMPORTANT

//          Exact request → order_item

//          Isse previous request ka supplier status
//          new request mein nahi aayega.
//       =================================================== */

//       LEFT JOIN ${orderItemTable} oi

//         ON oi.request_id =
//            r.row_id

//       /* ORDER */

//       LEFT JOIN ${orderTable} o

//         ON o.row_id =
//            oi.order_id

//       /* SUPPLIER */

//       LEFT JOIN ${supplierTable} sup

//         ON sup.row_id =
//            o.supplier_id

//       /* ===================================================
//          LATEST CHALLAN OF CURRENT ORDER
//       =================================================== */

//       LEFT JOIN LATERAL (

//         SELECT

//           ch1.row_id,

//           ch1.is_verified,

//           ch1.dispatch_date

//         FROM ${chalanTable} ch1

//         WHERE ch1.order_id =
//               o.row_id

//         ORDER BY ch1.cr_on DESC

//         LIMIT 1

//       ) ch ON TRUE

//       ${whereClause}

//       ORDER BY r.cr_on DESC
//     `;

//     console.log("getCounterRequests query:", query);

//     // =====================================================
//     // EXECUTE
//     // =====================================================

//     const result = await db_query.customQuery(query, "Get Counter Requests");

//     console.log("getCounterRequests result:", result);

//     const requests = result.data || [];

//     // =====================================================
//     // GROUP REQUESTS
//     // =====================================================

//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,

//           cr_on: groupKey,

//           total_requests: 0,

//           total_requested_quantity: 0,

//           total_supplied_quantity: 0,

//           total_pending_quantity: 0,

//           requests: [],
//         };
//       }

//       // ===================================================
//       // REQUEST COUNT
//       // ===================================================

//       groupedRequests[groupKey].total_requests += 1;

//       // ===================================================
//       // REQUESTED
//       // ===================================================

//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0,
//       );

//       // ===================================================
//       // TOTAL SUPPLIED
//       // ===================================================

//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.total_supplied_quantity || 0,
//       );

//       // ===================================================
//       // TOTAL REMAINING
//       // ===================================================

//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.remaining_quantity || 0,
//       );

//       // ===================================================
//       // INDIVIDUAL REQUEST
//       // ===================================================

//       groupedRequests[groupKey].requests.push(item);
//     });

//     // =====================================================
//     // FINAL DATA
//     // =====================================================

//     const data = Object.values(groupedRequests);

//     return libFunc.sendResponse(res, {
//       status: 0,

//       msg: "Counter requests fetched successfully",

//       data,
//     });
//   } catch (error) {
//     console.log("getCounterRequests error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,

//       msg: "Something went wrong",

//       error: error.message,
//     });
//   }
// }

async function getCounterRequests(req, res) {
  try {
    const user = req.data;

    const requestTable = schema + ".counter_requests";
    const counterTable = schema + ".counters";
    const sweetTable = schema + ".sweets";
    const orderTable = schema + ".orders";
    const orderItemTable = schema + ".order_items";
    const supplierTable = schema + ".suppliers";
    const chalanTable = schema + ".chalans";

    // =====================================================
    // ROLE CONDITIONS
    // =====================================================

    let conditions = ["1=1"];

    // COUNTER USER → OWN REQUESTS
    if (user.user_role === "COUNTER_USER") {
      if (!user.counterId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Counter ID not found",
        });
      }

      conditions.push(`r.counter_id = '${user.counterId}'`);
    }

    // SHOP ADMIN → ALL COUNTERS OF SHOP
    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found",
        });
      }

      conditions.push(`c.shop_id = '${user.shopId}'`);
    }

    // ADMIN → ALL REQUESTS

    const whereClause = `
      WHERE ${conditions.join(" AND ")}
    `;

    // =====================================================
    // MAIN QUERY
    // =====================================================

    const query = `
      SELECT

        /* =================================================
           REQUEST DETAILS
        ================================================= */

        r.row_id,

        CONCAT(
          'REQ-',
          r.id
        ) AS requested_order,

        r.quantity::numeric AS requested_quantity,

        /* NEW: REQUEST UNIT */
        r.request_unit,

        /* NEW: BASIC QUANTITY */
        r.basic_quantity::numeric AS basic_quantity,


        r.basic_quantity::numeric AS basic_quantity,

CONCAT(
  r.basic_quantity::numeric::integer,
  ' ',
  COALESCE(s.unit, '')
) AS basic_quantity_with_unit,

        r.status AS shop_status,

        TO_CHAR(
          r.cr_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS cr_on,

        TO_CHAR(
          r.cr_on,
          'YYYY-MM-DD HH24:MI'
        ) AS request_group,


        /* =================================================
           COUNTER
        ================================================= */

        c.row_id AS counter_id,

        c.counter_name,


        /* =================================================
           SWEET
        ================================================= */

        s.row_id AS sweet_id,

        s.sweet_name,
        s.hindi_sweets_name,

        r.request_unit AS unit, 

        /* NEW: BULK UNIT */
        s.bulk_unit,

        /* NEW: BULK CONVERSION */
        s.bulk_conversion,

        /* NEW: BULK PRICE */
        s.bulk_price,


        /* =================================================
           ORDER DETAILS
        ================================================= */

        oi.order_id,

        CASE
          WHEN o.id IS NOT NULL
          THEN CONCAT('ORD-', o.id)
          ELSE NULL
        END AS order_number,

        o.order_type,

        o.parent_order_id,

        o.order_status,

        o.resolution_status,


        /* =================================================
           NEW: ROOT ORDER TRACKING
        ================================================= */

        CASE
          WHEN o.order_type = 'REORDER'
          THEN root_order.row_id
          ELSE o.row_id
        END AS root_order_id,

        CASE
          WHEN o.order_type = 'REORDER'
               AND root_order.id IS NOT NULL
          THEN CONCAT('ORD-', root_order.id)

          WHEN o.id IS NOT NULL
          THEN CONCAT('ORD-', o.id)

          ELSE NULL
        END AS root_order_number,


        /* =================================================
           SUPPLIER
        ================================================= */

        sup.row_id AS supplier_id,

        sup.supplier_name,


        /* =================================================
           CURRENT ORDER ITEM STATUS
           EXISTING KEYS
        ================================================= */

        COALESCE(
          oi.item_status,
          'PENDING'
        ) AS supplier_status,

        COALESCE(
          oi.supplied_quantity,
          0
        )::numeric AS supplied_quantity,


        /* =================================================
           NEW: VERIFIED SUPPLIED QUANTITY
        ================================================= */

        CASE
          WHEN ch.is_verified = TRUE
          THEN COALESCE(
            oi.supplied_quantity,
            0
          )::numeric
          ELSE 0
        END AS verified_supplied_quantity,


        /* =================================================
           CANCELLED QUANTITY
           EXISTING KEY
        ================================================= */

        COALESCE(
          oi.cancelled_quantity,
          0
        )::numeric AS cancelled_quantity,


        /* =================================================
           REORDER SUPPLIED QUANTITY
           EXISTING KEY

           Only VERIFIED challan supply count hogi.
        ================================================= */

        COALESCE(
          (
            SELECT SUM(

              CASE
                WHEN child_ch.is_verified = TRUE
                THEN COALESCE(
                  child.supplied_quantity,
                  0
                )::numeric
                ELSE 0
              END

            )

            FROM ${orderItemTable} child

            INNER JOIN ${orderTable} child_order
              ON child_order.row_id =
                 child.order_id

            LEFT JOIN LATERAL (

              SELECT
                ch2.is_verified

              FROM ${chalanTable} ch2

              WHERE ch2.order_id =
                    child_order.row_id

              ORDER BY ch2.cr_on DESC

              LIMIT 1

            ) child_ch ON TRUE

            WHERE child.parent_order_item_id =
                  oi.row_id

              AND child_order.order_type =
                  'REORDER'

          ),
          0
        )::numeric AS reorder_supplied_quantity,


        /* =================================================
           NEW: REORDER REQUESTED QUANTITY

           IMPORTANT:
           order_items.quantity is TEXT
           so default is '0', then numeric cast.
        ================================================= */

        COALESCE(
          (
            SELECT SUM(
              COALESCE(
                child.quantity,
                '0'
              )::numeric
            )

            FROM ${orderItemTable} child

            INNER JOIN ${orderTable} child_order
              ON child_order.row_id =
                 child.order_id

            WHERE child.parent_order_item_id =
                  oi.row_id

              AND child_order.order_type =
                  'REORDER'

          ),
          0
        )::numeric AS reorder_requested_quantity,


        /* =================================================
           NEW: REORDER COUNT
        ================================================= */

        COALESCE(
          (
            SELECT COUNT(*)

            FROM ${orderItemTable} child

            INNER JOIN ${orderTable} child_order
              ON child_order.row_id =
                 child.order_id

            WHERE child.parent_order_item_id =
                  oi.row_id

              AND child_order.order_type =
                  'REORDER'

          ),
          0
        ) AS reorder_count,


        /* =================================================
           TOTAL SUPPLIED

           Existing key.
           Original verified supply
           +
           Reorder verified supply
        ================================================= */

        (
          CASE
            WHEN ch.is_verified = TRUE
            THEN COALESCE(
              oi.supplied_quantity,
              0
            )::numeric
            ELSE 0
          END

          +

          COALESCE(
            (
              SELECT SUM(

                CASE
                  WHEN child_ch.is_verified = TRUE
                  THEN COALESCE(
                    child.supplied_quantity,
                    0
                  )::numeric
                  ELSE 0
                END

              )

              FROM ${orderItemTable} child

              INNER JOIN ${orderTable} child_order
                ON child_order.row_id =
                   child.order_id

              LEFT JOIN LATERAL (

                SELECT
                  ch2.is_verified

                FROM ${chalanTable} ch2

                WHERE ch2.order_id =
                      child_order.row_id

                ORDER BY ch2.cr_on DESC

                LIMIT 1

              ) child_ch ON TRUE

              WHERE child.parent_order_item_id =
                    oi.row_id

                AND child_order.order_type =
                    'REORDER'

            ),
            0
          )::numeric

        ) AS total_supplied_quantity,


        /* =================================================
           NEW: TOTAL CANCELLED QUANTITY
        ================================================= */

        (
          COALESCE(
            oi.cancelled_quantity,
            0
          )::numeric

          +

          COALESCE(
            (
              SELECT SUM(
                COALESCE(
                  child.cancelled_quantity,
                  0
                )::numeric
              )

              FROM ${orderItemTable} child

              INNER JOIN ${orderTable} child_order
                ON child_order.row_id =
                   child.order_id

              WHERE child.parent_order_item_id =
                    oi.row_id

                AND child_order.order_type =
                    'REORDER'

            ),
            0
          )::numeric

        ) AS total_cancelled_quantity,


        /* =================================================
           REMAINING QUANTITY

           Existing key.

           Requested
           -
           Original verified supplied
           -
           Reorder verified supplied
           -
           Cancelled
        ================================================= */

        GREATEST(

          r.quantity::numeric

          -

          (
            CASE
              WHEN ch.is_verified = TRUE
              THEN COALESCE(
                oi.supplied_quantity,
                0
              )::numeric
              ELSE 0
            END

            +

            COALESCE(
              (
                SELECT SUM(

                  CASE
                    WHEN child_ch.is_verified = TRUE
                    THEN COALESCE(
                      child.supplied_quantity,
                      0
                    )::numeric
                    ELSE 0
                  END

                )

                FROM ${orderItemTable} child

                INNER JOIN ${orderTable} child_order
                  ON child_order.row_id =
                     child.order_id

                LEFT JOIN LATERAL (

                  SELECT
                    ch2.is_verified

                  FROM ${chalanTable} ch2

                  WHERE ch2.order_id =
                        child_order.row_id

                  ORDER BY ch2.cr_on DESC

                  LIMIT 1

                ) child_ch ON TRUE

                WHERE child.parent_order_item_id =
                      oi.row_id

                  AND child_order.order_type =
                      'REORDER'

              ),
              0
            )::numeric

          )

          -

          (
            COALESCE(
              oi.cancelled_quantity,
              0
            )::numeric

            +

            COALESCE(
              (
                SELECT SUM(
                  COALESCE(
                    child.cancelled_quantity,
                    0
                  )::numeric
                )

                FROM ${orderItemTable} child

                INNER JOIN ${orderTable} child_order
                  ON child_order.row_id =
                     child.order_id

                WHERE child.parent_order_item_id =
                      oi.row_id

                  AND child_order.order_type =
                      'REORDER'

              ),
              0
            )::numeric

          ),

          0

        ) AS remaining_quantity,


        /* =================================================
           NEW: FINAL TRACKING STATUS
        ================================================= */

        CASE

          WHEN
            GREATEST(

              r.quantity::numeric

              -

              (
                CASE
                  WHEN ch.is_verified = TRUE
                  THEN COALESCE(
                    oi.supplied_quantity,
                    0
                  )::numeric
                  ELSE 0
                END

                +

                COALESCE(
                  (
                    SELECT SUM(

                      CASE
                        WHEN child_ch.is_verified = TRUE
                        THEN COALESCE(
                          child.supplied_quantity,
                          0
                        )::numeric
                        ELSE 0
                      END

                    )

                    FROM ${orderItemTable} child

                    INNER JOIN ${orderTable} child_order
                      ON child_order.row_id =
                         child.order_id

                    LEFT JOIN LATERAL (

                      SELECT
                        ch2.is_verified

                      FROM ${chalanTable} ch2

                      WHERE ch2.order_id =
                            child_order.row_id

                      ORDER BY ch2.cr_on DESC

                      LIMIT 1

                    ) child_ch ON TRUE

                    WHERE child.parent_order_item_id =
                          oi.row_id

                      AND child_order.order_type =
                          'REORDER'

                  ),
                  0
                )::numeric

              )

              -

              (
                COALESCE(
                  oi.cancelled_quantity,
                  0
                )::numeric

                +

                COALESCE(
                  (
                    SELECT SUM(
                      COALESCE(
                        child.cancelled_quantity,
                        0
                      )::numeric
                    )

                    FROM ${orderItemTable} child

                    INNER JOIN ${orderTable} child_order
                      ON child_order.row_id =
                         child.order_id

                    WHERE child.parent_order_item_id =
                          oi.row_id

                      AND child_order.order_type =
                          'REORDER'

                  ),
                  0
                )::numeric

              ),

              0

            ) = 0

            AND

            (
              CASE
                WHEN ch.is_verified = TRUE
                THEN COALESCE(
                  oi.supplied_quantity,
                  0
                )::numeric
                ELSE 0
              END

              +

              COALESCE(
                (
                  SELECT SUM(

                    CASE
                      WHEN child_ch.is_verified = TRUE
                      THEN COALESCE(
                        child.supplied_quantity,
                        0
                      )::numeric
                      ELSE 0
                    END

                  )

                  FROM ${orderItemTable} child

                  INNER JOIN ${orderTable} child_order
                    ON child_order.row_id =
                       child.order_id

                  LEFT JOIN LATERAL (

                    SELECT
                      ch2.is_verified

                    FROM ${chalanTable} ch2

                    WHERE ch2.order_id =
                          child_order.row_id

                    ORDER BY ch2.cr_on DESC

                    LIMIT 1

                  ) child_ch ON TRUE

                  WHERE child.parent_order_item_id =
                        oi.row_id

                    AND child_order.order_type =
                        'REORDER'

                ),
                0
              )::numeric

            ) > 0

          THEN 'COMPLETED'


          WHEN
            (
              COALESCE(
                oi.cancelled_quantity,
                0
              )::numeric

              +

              COALESCE(
                (
                  SELECT SUM(
                    COALESCE(
                      child.cancelled_quantity,
                      0
                    )::numeric
                  )

                  FROM ${orderItemTable} child

                  INNER JOIN ${orderTable} child_order
                    ON child_order.row_id =
                       child.order_id

                  WHERE child.parent_order_item_id =
                        oi.row_id

                    AND child_order.order_type =
                        'REORDER'

                ),
                0
              )::numeric

            ) >= r.quantity::numeric

          THEN 'CANCELLED'


          WHEN
            COALESCE(
              (
                SELECT COUNT(*)

                FROM ${orderItemTable} child

                INNER JOIN ${orderTable} child_order
                  ON child_order.row_id =
                     child.order_id

                WHERE child.parent_order_item_id =
                      oi.row_id

                  AND child_order.order_type =
                      'REORDER'

              ),
              0
            ) > 0

          THEN 'REORDER_PENDING'


          WHEN
            (
              CASE
                WHEN ch.is_verified = TRUE
                THEN COALESCE(
                  oi.supplied_quantity,
                  0
                )::numeric
                ELSE 0
              END
            ) > 0

          THEN 'PARTIAL'


          ELSE 'PENDING'

        END AS final_status,


        /* =================================================
           REMAINING ACTION
           EXISTING KEYS
        ================================================= */

        COALESCE(
          oi.remaining_action,
          'PENDING'
        ) AS remaining_action,

        TO_CHAR(
          oi.remaining_action_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS remaining_action_on,


        /* =================================================
           CURRENT ORDER CHALLAN
           EXISTING KEYS
        ================================================= */

        ch.row_id AS chalan_id,

        CASE
          WHEN ch.row_id IS NOT NULL
          THEN TRUE
          ELSE FALSE
        END AS challan_created,

        COALESCE(
          ch.is_verified,
          FALSE
        ) AS challan_verified,

        CASE

          WHEN ch.row_id IS NULL
            THEN 'NOT_CREATED'

          WHEN ch.is_verified = TRUE
            THEN 'VERIFIED'

          ELSE 'PENDING_VERIFICATION'

        END AS challan_status,

        TO_CHAR(
          ch.dispatch_date,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS dispatch_date,


        /* =================================================
           REORDER ORDERS

           EXISTING RESPONSE STRUCTURE PRESERVED
        ================================================= */

        COALESCE(

          (
            SELECT json_agg(

              json_build_object(

                'order_id',
                child_order.row_id,

                'order_number',
                CONCAT(
                  'ORD-',
                  child_order.id
                ),

                'order_type',
                child_order.order_type,

                'parent_order_id',
                child_order.parent_order_id,

                'order_status',
                child_order.order_status,

                'resolution_status',
                child_order.resolution_status,

                'requested_quantity',
                child_item.quantity::numeric,

                'supplied_quantity',
                COALESCE(
                  child_item.supplied_quantity,
                  0
                )::numeric,

                'cancelled_quantity',
                COALESCE(
                  child_item.cancelled_quantity,
                  0
                )::numeric,

                'remaining_quantity',

                GREATEST(

                  child_item.quantity::numeric

                  -

                  CASE
                    WHEN child_ch.is_verified = TRUE
                    THEN COALESCE(
                      child_item.supplied_quantity,
                      0
                    )::numeric
                    ELSE 0
                  END

                  -

                  COALESCE(
                    child_item.cancelled_quantity,
                    0
                  )::numeric,

                  0

                ),

                'item_status',
                COALESCE(
                  child_item.item_status,
                  'PENDING'
                ),

                'remaining_action',
                COALESCE(
                  child_item.remaining_action,
                  'PENDING'
                ),

                'chalan_id',
                child_ch.row_id,

                'challan_status',

                CASE

                  WHEN child_ch.row_id IS NULL
                    THEN 'NOT_CREATED'

                  WHEN child_ch.is_verified = TRUE
                    THEN 'VERIFIED'

                  ELSE 'PENDING_VERIFICATION'

                END,

                'dispatch_date',

                TO_CHAR(
                  child_ch.dispatch_date,
                  'YYYY-MM-DD HH24:MI:SS'
                ),

                'created_at',

                TO_CHAR(
                  child_order.cr_on,
                  'YYYY-MM-DD HH24:MI:SS'
                )

              )

              ORDER BY child_order.cr_on DESC

            )

            FROM ${orderItemTable} child_item

            INNER JOIN ${orderTable} child_order
              ON child_order.row_id =
                 child_item.order_id

            LEFT JOIN LATERAL (

              SELECT

                ch2.row_id,

                ch2.is_verified,

                ch2.dispatch_date

              FROM ${chalanTable} ch2

              WHERE ch2.order_id =
                    child_order.row_id

              ORDER BY ch2.cr_on DESC

              LIMIT 1

            ) child_ch ON TRUE

            WHERE child_item.parent_order_item_id =
                  oi.row_id

              AND child_order.order_type =
                  'REORDER'

          ),

          '[]'::json

        ) AS reorder_orders,


        /* =================================================
           ORDER DATES
           EXISTING KEYS
        ================================================= */

        TO_CHAR(
          o.cr_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS order_created_at,

        TO_CHAR(
          o.up_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS order_updated_at


      /* ===================================================
         TABLES
      =================================================== */

      FROM ${requestTable} r


      /* COUNTER */

      LEFT JOIN ${counterTable} c
        ON c.row_id =
           r.counter_id


      /* SWEET */

      LEFT JOIN ${sweetTable} s
        ON s.row_id =
           r.sweet_id


      /* ===================================================
         EXACT REQUEST → ORDER ITEM
      =================================================== */

      LEFT JOIN ${orderItemTable} oi
        ON oi.request_id =
           r.row_id


      /* ORDER */

      LEFT JOIN ${orderTable} o
        ON o.row_id =
           oi.order_id


      /* ===================================================
         ROOT ORDER

         NORMAL → itself
         REORDER → parent order
      =================================================== */

      LEFT JOIN ${orderTable} root_order
        ON root_order.row_id =
           CASE

             WHEN o.order_type = 'REORDER'
             THEN o.parent_order_id

             ELSE o.row_id

           END


      /* SUPPLIER */

      LEFT JOIN ${supplierTable} sup
        ON sup.row_id =
           o.supplier_id


      /* ===================================================
         LATEST CHALLAN OF CURRENT ORDER
      =================================================== */

      LEFT JOIN LATERAL (

        SELECT

          ch1.row_id,

          ch1.is_verified,

          ch1.dispatch_date

        FROM ${chalanTable} ch1

        WHERE ch1.order_id =
              o.row_id

        ORDER BY ch1.cr_on DESC

        LIMIT 1

      ) ch ON TRUE


      ${whereClause}


      ORDER BY r.cr_on DESC
    `;

    console.log("getCounterRequests query:", query);

    // =====================================================
    // EXECUTE
    // =====================================================

    const result = await db_query.customQuery(query, "Get Counter Requests");

    console.log("getCounterRequests result:", result);

    const requests = result.data || [];

    // =====================================================
    // GROUP REQUESTS
    // EXISTING RESPONSE STRUCTURE
    // =====================================================

    const groupedRequests = {};

    requests.forEach((item) => {
      const groupKey = item.request_group;

      if (!groupedRequests[groupKey]) {
        groupedRequests[groupKey] = {
          request_group: groupKey,

          cr_on: groupKey,

          total_requests: 0,

          total_requested_quantity: 0,

          total_supplied_quantity: 0,

          total_pending_quantity: 0,

          requests: [],
        };
      }

      // ===================================================
      // REQUEST COUNT
      // ===================================================

      groupedRequests[groupKey].total_requests += 1;

      // ===================================================
      // REQUESTED
      // ===================================================

      groupedRequests[groupKey].total_requested_quantity += Number(
        item.requested_quantity || 0,
      );

      // ===================================================
      // TOTAL SUPPLIED
      // ===================================================

      groupedRequests[groupKey].total_supplied_quantity += Number(
        item.total_supplied_quantity || 0,
      );

      // ===================================================
      // TOTAL REMAINING
      // ===================================================

      groupedRequests[groupKey].total_pending_quantity += Number(
        item.remaining_quantity || 0,
      );

      // ===================================================
      // INDIVIDUAL REQUEST
      // ===================================================

      groupedRequests[groupKey].requests.push(item);
    });

    // =====================================================
    // FINAL DATA
    // =====================================================

    const data = Object.values(groupedRequests);

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Counter requests fetched successfully",

      data,
    });
  } catch (error) {
    console.log("getCounterRequests error:", error);

    return libFunc.sendResponse(res, {
      status: 1,

      msg: "Something went wrong",

      error: error.message,
    });
  }
}

// {
//   "counter_id": "counter_123",
//   "order_status": "PENDING",
//   "from_date": "2026-03-01",
//   "to_date": "2026-03-21"
// }

// async function updateOrderStatus(req, res) {
//   try {
//     const orderTable = schema + ".orders";
//     const userTable = schema + ".users";

//     const { order_id, order_status } = req.data || {};

//     // 🔹 Validation
//     if (!order_id || !order_status) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order ID and Status required",
//       });
//     }

//     // 🔹 Check order exists + get shop_id
//     const orderCheck = await db_query.customQuery(`
//       SELECT order_status, shop_id
//       FROM ${orderTable}
//       WHERE row_id = '${order_id.trim()}'
//     `);

//     if (!orderCheck.data || orderCheck.data.length === 0) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Invalid order",
//       });
//     }

//     const currentStatus = orderCheck.data[0].order_status;
//     const shopId = orderCheck.data[0].shop_id;

//     // 🔥 Rules
//     if (currentStatus === "COMPLETED") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Completed order cannot be updated",
//       });
//     }

//     if (currentStatus === "PENDING" && order_status !== "DISPATCHED") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Only DISPATCHED allowed from PENDING",
//       });
//     }

//     if (currentStatus === "DISPATCHED" && order_status !== "COMPLETED") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Only COMPLETED allowed from DISPATCHED",
//       });
//     }

//     // 🔹 Update
//     const resp = await db_query.addData(
//       orderTable,
//       { order_status },
//       order_id.trim(),
//       "Order",
//     );

//     // 🔔 Notification (AFTER UPDATE SUCCESS)

//     // 🟠 Notify Shop Admin
//     const shopAdmins = await db_query.customQuery(`
//       SELECT row_id FROM ${userTable}
//       WHERE role = 'SHOP_ADMIN'
//       AND shop_id = '${shopId}'
//     `);

//     if (shopAdmins.data?.length) {
//       for (let admin of shopAdmins.data) {
//         await createNotification({
//           user_id: admin.row_id,
//           title: "Order Status Updated",
//           message: `Order ${order_status}`,
//           type: "ORDER",
//           reference_id: order_id,
//         });
//       }
//     }

//     // 🔵 (Optional) Notify Counter Users
//     const counterUsers = await db_query.customQuery(`
//       SELECT DISTINCT u.row_id
//       FROM ${schema}.counter_requests r
//       LEFT JOIN ${userTable} u
//         ON u.counter_id = r.counter_id
//       WHERE r.row_id IN (
//         SELECT r.row_id FROM ${schema}.counter_requests r
//         JOIN ${schema}.order_items oi
//           ON oi.sweet_id = r.sweet_id
//         WHERE oi.order_id = '${order_id}'
//       )
//     `);

//     if (counterUsers.data?.length) {
//       for (let u of counterUsers.data) {
//         await createNotification({
//           user_id: u.row_id,
//           title: "Order Update",
//           message: `Your requested items are ${order_status}`,
//           type: "ORDER",
//           reference_id: order_id,
//         });
//       }
//     }

//     return libFunc.sendResponse(res, resp);
//   } catch (error) {
//     console.log("updateOrderStatus error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// PENDING → DISPATCHED → COMPLETED
//    ↓
// CANCELLED

async function cancelOrder(req, res) {
  try {
    const orderTable = schema + ".orders";

    const { order_id } = req.data || {};

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
      });
    }

    // 🔹 Check order
    const orderCheck = await db_query.customQuery(`
      SELECT order_status FROM ${orderTable}
      WHERE row_id = '${order_id.trim()}'
    `);

    if (!orderCheck.data || orderCheck.data.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order",
      });
    }

    const status = orderCheck.data[0].order_status;

    // 🔥 Rules
    if (status === "DISPATCHED") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Dispatched order cannot be cancelled",
      });
    }

    if (status === "COMPLETED") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Completed order cannot be cancelled",
      });
    }

    // 🔹 Cancel Order
    const resp = await db_query.addData(
      orderTable,
      { order_status: "CANCELLED" },
      order_id.trim(),
      "Order",
    );

    return libFunc.sendResponse(res, resp);
  } catch (error) {
    console.log("cancelOrder error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function updateOrderStatus(req, res) {
  try {
    const orderTable = schema + ".orders";
    const userTable = schema + ".users";
    const chalanTable = schema + ".chalans";
    const orderItemTable = schema + ".order_items";

    const { order_id, status } = req.data || {};
    const user = req.data;

    const validStatuses = [
      "PENDING",
      "ACCEPTED",
      "PARTIAL",
      "REJECTED",
      "DISPATCHED",
      "DELIVERED",
    ];

    // =========================
    // ROLE VALIDATION
    // =========================

    if (!["ADMIN", "SHOP_ADMIN", "SUPPLIER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =========================
    // BASIC VALIDATION
    // =========================

    if (!order_id || !status) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID and status required",
      });
    }

    const orderId = order_id.trim();
    const finalStatus = status.trim().toUpperCase();

    if (!validStatuses.includes(finalStatus)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid status",
      });
    }

    // =========================
    // GET ORDER
    // =========================

    const orderCheck = await db_query.customQuery(`
      SELECT
        row_id,
        supplier_id,
        shop_id,
        order_status
      FROM ${orderTable}
      WHERE row_id = '${orderId.replaceAll("'", "`")}'
    `);

    if (!orderCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order",
      });
    }

    const order = orderCheck.data[0];

    // =========================
    // SUPPLIER AUTHORIZATION
    // =========================

    if (user.user_role === "SUPPLIER") {
      if (!user.supplierId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier ID not found in token",
        });
      }

      if (order.supplier_id !== user.supplierId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Unauthorized order",
        });
      }

      // Supplier should not mark delivered.
      // Partial should normally be handled at item level.
      if (!["ACCEPTED", "REJECTED", "DISPATCHED"].includes(finalStatus)) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier cannot set this status",
        });
      }
    }

    // =========================
    // SHOP ADMIN AUTHORIZATION
    // =========================

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      if (order.shop_id !== user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Unauthorized shop order",
        });
      }

      if (finalStatus !== "DELIVERED") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop admin can only mark delivered",
        });
      }
    }

    // =========================
    // STATUS FLOW
    // =========================

    const currentStatus = order.order_status;

    const validFlow = {
      PENDING: ["ACCEPTED", "REJECTED"],

      ACCEPTED: ["DISPATCHED"],

      DISPATCHED: ["DELIVERED"],

      PARTIAL: ["DISPATCHED"],
    };

    if (
      validFlow[currentStatus] &&
      !validFlow[currentStatus].includes(finalStatus)
    ) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: `Invalid status transition from ${currentStatus} → ${finalStatus}`,
      });
    }

    // =========================
    // DISPATCHED → CHALAN REQUIRED
    // =========================

    if (finalStatus === "DISPATCHED") {
      const existingChalan = await db_query.customQuery(`
        SELECT row_id
        FROM ${chalanTable}
        WHERE order_id = '${orderId.replaceAll("'", "`")}'
      `);

      if (!existingChalan.data?.length) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Chalan not created yet. Please create chalan first.",
        });
      }
    }

    // =========================
    // UPDATE ORDER
    // =========================

    await db_query.addData(
      orderTable,
      {
        order_status: finalStatus,
      },
      orderId,
      "Order",
    );

    // =========================
    // NOTIFY SHOP ADMIN
    // =========================

    const shopAdmins = await db_query.customQuery(`
      SELECT row_id
      FROM ${userTable}
      WHERE role = 'SHOP_ADMIN'
      AND shop_id = '${order.shop_id}'
    `);

    if (shopAdmins.data?.length) {
      for (const admin of shopAdmins.data) {
        await createNotification({
          user_id: admin.row_id,
          title: "Order Status Updated",
          message: `Order is ${finalStatus}`,
          type: "ORDER",
          reference_id: orderId,
        });
      }
    }

    // =========================
    // NOTIFY SUPPLIER USERS
    // =========================

    const supplierUsers = await db_query.customQuery(`
      SELECT row_id
      FROM ${userTable}
      WHERE supplier_id = '${order.supplier_id}'
    `);

    if (supplierUsers.data?.length) {
      for (const supplierUser of supplierUsers.data) {
        await createNotification({
          user_id: supplierUser.row_id,
          title: "Order Update",
          message: `Order is ${finalStatus}`,
          type: "ORDER",
          reference_id: orderId,
        });
      }
    }

    // =========================
    // NOTIFY COUNTER USERS
    // =========================

    /*
      IMPORTANT:

      Do NOT find counter users using only sweet_id.

      order_items.request_id directly identifies
      the original counter request.
    */

    const counterUsers = await db_query.customQuery(`
      SELECT DISTINCT
        u.row_id
      FROM ${orderItemTable} oi

      INNER JOIN ${schema}.counter_requests r
        ON r.row_id = oi.request_id

      INNER JOIN ${userTable} u
        ON u.counter_id = r.counter_id

      WHERE oi.order_id = '${orderId.replaceAll("'", "`")}'
    `);

    if (counterUsers.data?.length) {
      for (const counterUser of counterUsers.data) {
        await createNotification({
          user_id: counterUser.row_id,
          title: "Order Update",
          message: `Your requested items are ${finalStatus}`,
          type: "ORDER",
          reference_id: orderId,
        });
      }
    }

    // =========================
    // RESPONSE
    // =========================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: `Order ${finalStatus} successfully`,
    });
  } catch (error) {
    console.log("updateOrderStatus error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function createChalan(req, res) {
//   const client = connect_db;

//   try {
//     const chalanTable = schema + ".chalans";
//     const orderTable = schema + ".orders";
//     const userTable = schema + ".users";
//     const requestTable = schema + ".counter_requests";
//     const itemTable = schema + ".order_items";
//     const chalanItemTable = schema + ".chalan_items";

//     const { order_id, dispatch_date, transport_details = "" } = req.data || {};
//     const user = req.data;

//     // 🔐 Role validation
//     if (user.user_role !== "SUPPLIER") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Only supplier can dispatch order",
//       });
//     }

//     if (!order_id) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order ID required",
//       });
//     }

//     // 📥 Get Order
//     const orderCheck = await db_query.customQuery(`
//       SELECT supplier_id, order_status, shop_id
//       FROM ${orderTable}
//       WHERE row_id = '${order_id.trim()}'
//     `);

//     if (!orderCheck.data?.length) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Invalid order",
//       });
//     }

//     const order = orderCheck.data[0];

//     // 🔐 Supplier ownership check
//     if (order.supplier_id !== user.supplierId) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Unauthorized order access",
//       });
//     }

//     // 🚦 Status validation
//     if (order.order_status === "DISPATCHED") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order already dispatched",
//       });
//     }

//     if (order.order_status !== "ACCEPTED") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order must be ACCEPTED before dispatch",
//       });
//     }

//     // 🔄 TRANSACTION START
//     await client.query("BEGIN");

//     // 🔁 Check existing chalan
//     const existingChalan = await db_query.customQuery(`
//       SELECT 1 FROM ${chalanTable}
//       WHERE order_id = '${order_id.trim()}'
//     `);

//     if (existingChalan.data?.length) {
//       await client.query("ROLLBACK");
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Chalan already exists",
//       });
//     }

//     // 📦 Create Chalan
//     const chalanRowId = libFunc.randomid();

//     await db_query.addData(chalanTable, {
//       row_id: chalanRowId,
//       order_id: order_id.trim(),
//       supplier_id: user.supplierId,
//       dispatch_date,
//       transport_details: transport_details.trim(),
//     });

//     // ===========================
//     // 🔥 MAIN LOGIC START
//     // ===========================

//     // 📥 Get order items + shelf life
//     const items = await db_query.customQuery(`
//       SELECT oi.sweet_id, oi.supplied_quantity, s.shelf_life_days
//       FROM ${itemTable} oi
//       LEFT JOIN ${schema}.sweets s ON s.row_id = oi.sweet_id
//       WHERE oi.order_id = '${order_id.trim()}'
//     `);

//     if (!items.data?.length) {
//       throw new Error("No items found in order");
//     }

//     // 📥 Get counter mapping
//     const counters = await db_query.customQuery(`
//       SELECT DISTINCT sweet_id, counter_id
//       FROM ${requestTable}
//       WHERE status = 'APPROVED'
//     `);

//     // ✅ Create counter map (FIX)
//     const counterMap = {};
//     for (let c of counters.data) {
//       if (!counterMap[c.sweet_id]) {
//         counterMap[c.sweet_id] = c.counter_id;
//       }
//     }

//     // 🔁 Loop items
//     for (let item of items.data) {
//       const sweet_id = item.sweet_id;
//       const qty = Number(item.supplied_quantity || 0);

//       if (qty <= 0) continue;

//       const counter_id = counterMap[sweet_id];

//       // 🔥 EXPIRY CALCULATION
//       const shelfLife = Number(item.shelf_life_days || 0);
//       const dispatchDateObj = new Date(dispatch_date);
//       dispatchDateObj.setDate(dispatchDateObj.getDate() + shelfLife);
//       const expiry_date = dispatchDateObj.toISOString().split("T")[0];

//       // 1️⃣ Insert chalan_items
//       await db_query.addData(chalanItemTable, {
//         row_id: libFunc.randomid(),
//         chalan_id: chalanRowId,
//         sweet_id,
//         dispatched_quantity: qty,
//       });

//       if (!counter_id) {
//         console.log("No counter found for sweet:", sweet_id);
//         continue;
//       }

//       // 🔍 Check inventory
//       const invCheck = await db_query.customQuery(`
//         SELECT quantity FROM ${schema}.inventory
//         WHERE counter_id='${counter_id}' AND sweet_id='${sweet_id}'
//       `);

//       if (invCheck.data?.length > 0) {
//         const existingQty = Number(invCheck.data[0].quantity || 0);
//         const newQty = existingQty + qty;

//         await client.query(`
//           UPDATE ${schema}.inventory
//           SET quantity = ${newQty},
//               expiry_date = '${expiry_date}'
//           WHERE counter_id='${counter_id}' AND sweet_id='${sweet_id}'
//         `);
//       } else {
//         await db_query.addData(schema + ".inventory", {
//           row_id: libFunc.randomid(),
//           counter_id,
//           sweet_id,
//           quantity: qty,
//           expiry_date: expiry_date,
//         });
//       }

//       // 🧾 Stock transaction log
//       await db_query.addData(schema + ".stock_transactions", {
//         row_id: libFunc.randomid(),
//         counter_id,
//         sweet_id,
//         transaction_type: "IN",
//         quantity: qty,
//         reference_id: chalanRowId,
//         notes: "Stock added via chalan",
//       });
//     }

//     // ===========================
//     // 🔥 MAIN LOGIC END
//     // ===========================

//     // 📊 Update Order
//     await db_query.addData(
//       orderTable,
//       { order_status: "DISPATCHED" },
//       order_id.trim(),
//       "Order",
//     );

//     // ✅ COMMIT
//     await client.query("COMMIT");

//     // ==============================
//     // 🔔 NOTIFICATIONS (same)
//     // ==============================

//     const shopAdmins = await db_query.customQuery(`
//       SELECT row_id FROM ${userTable}
//       WHERE role = 'SHOP_ADMIN'
//       AND shop_id = '${order.shop_id}'
//     `);

//     if (shopAdmins.data?.length) {
//       for (let admin of shopAdmins.data) {
//         await createNotification({
//           user_id: admin.row_id,
//           title: "Order Dispatched",
//           message: "Order has been dispatched by supplier",
//           type: "CHALLAN",
//           reference_id: chalanRowId,
//         });
//       }
//     }

//     const counterUsers = await db_query.customQuery(`
//       SELECT DISTINCT u.row_id
//       FROM ${requestTable} r
//       LEFT JOIN ${userTable} u ON u.counter_id = r.counter_id
//       WHERE r.status = 'APPROVED'
//       AND r.sweet_id IN (
//         SELECT sweet_id FROM ${itemTable}
//         WHERE order_id = '${order_id}'
//       )
//     `);

//     if (counterUsers.data?.length) {
//       for (let u of counterUsers.data) {
//         await createNotification({
//           user_id: u.row_id,
//           title: "Order Dispatched",
//           message: "Your requested items have been dispatched",
//           type: "CHALLAN",
//           reference_id: chalanRowId,
//         });
//       }
//     }

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Chalan created + inventory updated",
//       data: { chalan_id: chalanRowId },
//     });
//   } catch (error) {
//     console.log("createChalan error:", error);

//     try {
//       await connect_db.query("ROLLBACK");
//     } catch (e) {}

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function getAllChalans(req, res) {
  try {
    const user = req.data;

    const chalanTable = schema + ".chalans";
    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";
    const supplierTable = schema + ".suppliers";
    const shopTable = schema + ".shops";
    const counterTable = schema + ".counters";

    // =========================
    // ROLE VALIDATION
    // =========================

    if (!["SUPPLIER", "SHOP_ADMIN", "ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = [];

    // =========================
    // SUPPLIER
    // =========================

    if (user.user_role === "SUPPLIER") {
      if (!user.supplierId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier ID not found in token",
        });
      }

      conditions.push(`ch.supplier_id = '${user.supplierId}'`);
    }

    // =========================
    // SHOP ADMIN
    // =========================

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      conditions.push(`o.shop_id = '${user.shopId}'`);
    }

    // =========================
    // ADMIN
    // =========================
    // ADMIN can see all chalans

    const where =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // =========================
    // FETCH CHALANS
    // =========================

    const result = await db_query.customQuery(`
      SELECT

        -- Chalan
        ch.row_id AS chalan_id,
        ch.order_id,
        ch.dispatch_date::date::text AS dispatch_date,
        ch.transport_details,
        ch.is_verified,
        ch.verification_code,

        -- Order
        o.order_status,
        o.order_date,

        -- Shop
        sh.row_id AS shop_id,
        sh.shop_name,
        sh.city,
        sh.state,

        -- Supplier
        sup.row_id AS supplier_id,
        sup.supplier_name,

        -- Order Item
        oi.row_id AS order_item_id,
        oi.request_id,
        oi.sweet_id,
        oi.quantity AS requested_quantity,
        oi.item_status,
        oi.supplied_quantity,
        oi.reject_reason,

        -- Counter
        oi.counter_id,
        c.counter_name,
        c.location,

        -- Sweet
        s.sweet_name,
        s.hindi_sweets_name,
        oi.order_unit as unit,
        CONCAT(
  COALESCE(oi.basic_quantity, 0)::numeric::integer,
  ' ',
  COALESCE(s.unit, '')
) AS basic_quantity_with_unit

      FROM ${chalanTable} ch

      LEFT JOIN ${orderTable} o
        ON o.row_id = ch.order_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      LEFT JOIN ${supplierTable} sup
        ON sup.row_id = ch.supplier_id

      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id

      LEFT JOIN ${sweetTable} s
        ON s.row_id = oi.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = oi.counter_id

      ${where}

      -- Only actually supplied items
      AND oi.supplied_quantity > 0

      ORDER BY ch.cr_on DESC
    `);

    // =========================
    // GROUP CHALAN-WISE
    // =========================

    const chalanMap = {};

    for (const row of result.data || []) {
      if (!chalanMap[row.chalan_id]) {
        chalanMap[row.chalan_id] = {
          chalan_id: row.chalan_id,

          order_id: row.order_id,
          order_status: row.order_status,
          order_date: row.order_date,

          dispatch_date: row.dispatch_date,
          transport_details: row.transport_details,

          is_verified: row.is_verified,

          // ⚠️ Consider hiding this from normal responses
          verification_code: row.verification_code,

          shop: {
            shop_id: row.shop_id,
            shop_name: row.shop_name,
            city: row.city,
            state: row.state,
          },

          supplier: {
            supplier_id: row.supplier_id,
            supplier_name: row.supplier_name,
          },

          items: [],
        };
      }

      if (row.order_item_id) {
        chalanMap[row.chalan_id].items.push({
          order_item_id: row.order_item_id,
          request_id: row.request_id,

          sweet_id: row.sweet_id,
          sweet_name: row.sweet_name,
          unit: row.unit,

          requested_quantity: Number(row.requested_quantity || 0),

          supplied_quantity: Number(row.supplied_quantity || 0),
          basic_quantity_with_unit: row.basic_quantity_with_unit,

          item_status: row.item_status || "PENDING",

          reject_reason: row.reject_reason,

          counter: {
            counter_id: row.counter_id,
            counter_name: row.counter_name,
            location: row.location,
          },
        });
      }
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Chalans fetched successfully",
      data: Object.values(chalanMap),
    });
  } catch (error) {
    console.log("getAllChalans error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// {
//   fn: 'common_fn',
//   se: 'cr_challan',
//   data: {
//     order_id: '1774075290388_JnHQ',
//     supplier_id: '1774069330617_59r8',
//     dispatch_date: '2026-03-21',
//     transport_details: 'Truck RJ14 AB 1234'
//   }
// }

async function getSupplierOrders(req, res) {
  try {
    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";
    const shopTable = schema + ".shops";
    const counterTable = schema + ".counters";
    const supplierTable = schema + ".suppliers";

    const { supplier_id } = req.data || {};
    const user = req.data;

    console.log("getSupplierOrders user:", user);

    // =========================
    // ROLE VALIDATION
    // =========================
    if (!["SUPPLIER", "ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = [];

    // =========================
    // SUPPLIER
    // =========================
    if (user.user_role === "SUPPLIER") {
      if (!user.supplierId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier ID not found in token",
        });
      }

      conditions.push(`o.supplier_id = '${user.supplierId}'`);
    }

    // =========================
    // ADMIN
    // =========================
    if (user.user_role === "ADMIN") {
      if (!supplier_id) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Supplier ID required",
        });
      }

      conditions.push(
        `o.supplier_id = '${supplier_id.trim().replaceAll("'", "`")}'`,
      );
    }

    // =========================
    // SHOP ADMIN
    // =========================
    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      conditions.push(`o.shop_id = '${user.shopId}'`);
    }

    const whereCondition =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // =========================
    // FETCH ORDERS
    // =========================
    const result = await db_query.customQuery(`
      SELECT

        -- =========================
        -- ORDER
        -- =========================
        o.row_id AS order_id,
        o.order_status,
        o.order_date,

        o.order_type,
        o.parent_order_id,
        o.resolution_status,

        -- =========================
        -- SUPPLIER
        -- =========================
        sup.row_id AS supplier_id,
        sup.supplier_name,

        -- =========================
        -- SHOP
        -- =========================
        sh.row_id AS shop_id,
        sh.shop_name,
        sh.city,
        sh.state,

        -- =========================
        -- ORDER ITEM
        -- =========================
        oi.row_id AS order_item_id,
        oi.request_id,

        oi.sweet_id,
        oi.quantity,

        /* NEW: ORDER UNIT */
        oi.order_unit,

        /* NEW: BASIC QUANTITY */
        oi.basic_quantity,

        -- =========================
        -- ITEM PROCESSING
        -- =========================
        oi.item_status,
        oi.supplied_quantity,
        oi.reject_reason,
        oi.basic_quantity,

        -- =========================
        -- REORDER FIELDS
        -- =========================
        oi.parent_order_item_id,
        oi.cancelled_quantity,
        oi.remaining_action,
        oi.remaining_action_on,

        -- =========================
        -- COUNTER
        -- =========================
        oi.counter_id,
        c.counter_name,
        c.location,

        -- =========================
        -- SWEET
        -- =========================
        s.sweet_name,
        s.hindi_sweets_name,
        oi.order_unit as unit,

        CONCAT(
  COALESCE(oi.basic_quantity, 0)::numeric::integer,
  ' ',
  COALESCE(s.unit, '')
) AS basic_quantity_with_unit,

        -- =========================
        -- REORDER SUPPLIED QUANTITY
        -- =========================
        COALESCE(
          (
            SELECT SUM(
              COALESCE(child.supplied_quantity, 0)
            )
            FROM ${itemTable} child
            WHERE child.parent_order_item_id = oi.row_id
          ),
          0
        ) AS reorder_supplied_quantity,

        -- =========================
        -- REMAINING QUANTITY
        -- =========================
        GREATEST(
          0,

          -- ORIGINAL QUANTITY
          COALESCE(
            NULLIF(TRIM(oi.quantity), '')::numeric,
            0
          )

          -

          -- CURRENT ORDER SUPPLIED
          COALESCE(
            oi.supplied_quantity,
            0
          )

          -

          -- REORDER SUPPLIED
          COALESCE(
            (
              SELECT SUM(
                COALESCE(child.supplied_quantity, 0)
              )
              FROM ${itemTable} child
              WHERE child.parent_order_item_id = oi.row_id
            ),
            0
          )

          -

          -- CANCELLED QUANTITY
          COALESCE(
            oi.cancelled_quantity,
            0
          )

        ) AS remaining_quantity

      FROM ${orderTable} o

      -- =========================
      -- SHOP
      -- =========================
      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      -- =========================
      -- SUPPLIER
      -- =========================
      LEFT JOIN ${supplierTable} sup
        ON sup.row_id = o.supplier_id

      -- =========================
      -- ORDER ITEMS
      -- =========================
      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id

      -- =========================
      -- SWEET
      -- =========================
      LEFT JOIN ${sweetTable} s
        ON s.row_id = oi.sweet_id

      -- =========================
      -- COUNTER
      -- =========================
      LEFT JOIN ${counterTable} c
        ON c.row_id = oi.counter_id

      ${whereCondition}

      ORDER BY
        o.order_date DESC,
        oi.cr_on ASC
    `);

    // =========================
    // HANDLE DB RESULT
    // =========================
    const rows = Array.isArray(result) ? result : result.data || [];

    // =========================
    // NO DATA
    // =========================
    if (rows.length === 0) {
      return libFunc.sendResponse(res, {
        status: 0,
        msg: "No orders found",
        data: [],
      });
    }

    // =========================
    // GROUP ORDERS
    // =========================
    const ordersMap = {};

    for (const row of rows) {
      // =========================
      // CREATE ORDER
      // =========================
      if (!ordersMap[row.order_id]) {
        ordersMap[row.order_id] = {
          order_id: row.order_id,
          order_status: row.order_status,
          order_date: row.order_date,

          // REORDER
          order_type: row.order_type || "NORMAL",
          parent_order_id: row.parent_order_id || null,
          resolution_status: row.resolution_status || "OPEN",

          // =========================
          // SUPPLIER
          // =========================
          supplier: {
            supplier_id: row.supplier_id,
            supplier_name: row.supplier_name,
          },

          // =========================
          // SHOP
          // =========================
          shop: {
            shop_id: row.shop_id,
            shop_name: row.shop_name,
            city: row.city,
            state: row.state,
          },

          items: [],
        };
      }

      // =========================
      // ADD ITEM
      // =========================
      if (row.order_item_id) {
        const requestedQuantity = Number(row.quantity || 0);

        const suppliedQuantity = Number(row.supplied_quantity || 0);

        const reorderSuppliedQuantity = Number(
          row.reorder_supplied_quantity || 0,
        );

        const cancelledQuantity = Number(row.cancelled_quantity || 0);

        const remainingQuantity = Math.max(
          0,
          Number(row.remaining_quantity || 0),
        );

        ordersMap[row.order_id].items.push({
          // =========================
          // ORDER ITEM
          // =========================
          order_item_id: row.order_item_id,
          request_id: row.request_id,

          // =========================
          // REORDER RELATION
          // =========================
          parent_order_item_id: row.parent_order_item_id || null,

          // =========================
          // SWEET
          // =========================
          sweet_id: row.sweet_id,
          sweet_name: row.sweet_name,
          unit: row.unit,

          // NEW: REQUESTED ORDER UNIT
          order_unit: row.order_unit,

          // NEW: BASIC QUANTITY
          basic_quantity: Number(row.basic_quantity || 0),
          basic_quantity_with_unit: row.basic_quantity_with_unit,

          // =========================
          // QUANTITY
          // =========================
          quantity: requestedQuantity,

          // =========================
          // COUNTER
          // =========================
          counter_id: row.counter_id,
          counter_name: row.counter_name,
          location: row.location,

          // =========================
          // SUPPLIER PROCESSING
          // =========================
          item_status: row.item_status || "PENDING",

          supplied_quantity: suppliedQuantity,

          reject_reason: row.reject_reason,

          // =========================
          // REORDER
          // =========================
          reorder_supplied_quantity: reorderSuppliedQuantity,

          cancelled_quantity: cancelledQuantity,

          remaining_quantity: remainingQuantity,

          remaining_action: row.remaining_action || "PENDING",

          remaining_action_on: row.remaining_action_on || null,
        });
      }
    }

    // =========================
    // FINAL DATA
    // =========================
    const finalData = Object.values(ordersMap);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Supplier orders fetched successfully",
      data: finalData,
    });
  } catch (error) {
    console.log("getSupplierOrders error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// Order → DISPATCHED
//         ↓
// Receive Order API
//         ↓
// Inventory + Stock Transaction
//         ↓
// Order → COMPLETED

async function receiveOrder(req, res) {
  try {
    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const inventoryTable = schema + ".inventory";
    const transactionTable = schema + ".stock_transactions";

    const { order_id, counter_id } = req.data || {};

    // 🔹 Validation
    if (!order_id || !counter_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID and Counter ID required",
      });
    }

    // 🔹 Check Order
    const orderCheck = await db_query.customQuery(`
      SELECT order_status FROM ${orderTable}
      WHERE row_id = '${order_id.trim()}'
    `);

    if (!orderCheck.data || orderCheck.data.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order",
      });
    }

    const status = orderCheck.data[0].order_status;

    if (status === "COMPLETED") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order already completed",
      });
    }

    if (status !== "DISPATCHED") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order not dispatched yet",
      });
    }

    // 🔥 START TRANSACTION
    await connect_db.query("BEGIN");

    // 🔹 Get Order Items
    const items = await db_query.customQuery(`
      SELECT sweet_id, quantity
      FROM ${itemTable}
      WHERE order_id = '${order_id.trim()}'
    `);

    for (let item of items.data) {
      const sweet_id = item.sweet_id;
      const qty = Number(item.quantity);

      // 🔹 Insert stock transaction (IN)
      await db_query.addData(transactionTable, {
        row_id: libFunc.randomid(),
        counter_id: counter_id.trim(),
        sweet_id,
        transaction_type: "IN",
        quantity: qty,
        reference_id: order_id,
        notes: "Stock received from order",
      });

      // 🔹 Check inventory
      const existing = await db_query.customQuery(`
        SELECT row_id, quantity FROM ${inventoryTable}
        WHERE counter_id = '${counter_id}'
        AND sweet_id = '${sweet_id}'
      `);

      if (existing.data && existing.data.length > 0) {
        const currentQty = Number(existing.data[0].quantity);
        const newQty = currentQty + qty;

        // 🔹 Update inventory
        await query.update_data(
          inventoryTable,
          { quantity: newQty },
          {
            counter_id,
            sweet_id,
          },
        );
      } else {
        // 🔹 Insert new inventory
        await db_query.addData(inventoryTable, {
          row_id: libFunc.randomid(),
          counter_id,
          sweet_id,
          quantity: qty,
        });
      }
    }

    // 🔹 Update Order Status → COMPLETED
    await db_query.addData(
      orderTable,
      { order_status: "COMPLETED" },
      order_id.trim(),
      "Order",
    );

    // 🔥 COMMIT
    await connect_db.query("COMMIT");

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Order received and stock updated successfully",
    });
  } catch (error) {
    console.log("receiveOrder error:", error);

    try {
      await connect_db.query("ROLLBACK");
    } catch (e) {}

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function getChalansBySupplier(req, res) {
  try {
    const chalanTable = schema + ".chalans";
    const orderTable = schema + ".orders";

    const { supplier_id } = req.data || {};

    if (!supplier_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Supplier ID required",
      });
    }

    const result = await db_query.customQuery(`
      SELECT
        ch.row_id AS chalan_id,
        ch.order_id,
        ch.dispatch_date,
        ch.transport_details,

        o.order_status,
        o.order_date

      FROM ${chalanTable} ch
      LEFT JOIN ${orderTable} o
        ON o.row_id = ch.order_id

      WHERE ch.supplier_id = '${supplier_id.trim()}'
      ORDER BY ch.dispatch_date DESC
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Chalans fetched successfully",
      data: result.data || [],
    });
  } catch (error) {
    console.log("getChalansBySupplier error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function getChalansByOrder(req, res) {
  try {
    const chalanTable = schema + ".chalans";

    const { order_id } = req.data || {};

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
      });
    }

    const result = await db_query.customQuery(`
      SELECT
        row_id AS chalan_id,
        order_id,
        supplier_id,
        dispatch_date,
        transport_details,
        cr_on
      FROM ${chalanTable}
      WHERE order_id = '${order_id.trim()}'
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Chalan fetched successfully",
      data: result.data || [],
    });
  } catch (error) {
    console.log("getChalansByOrder error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function trackDispatch(req, res) {
  try {
    const orderTable = schema + ".orders";
    const chalanTable = schema + ".chalans";
    const supplierTable = schema + ".suppliers";
    const itemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";

    const { order_id } = req.data || {};

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
      });
    }

    const result = await db_query.customQuery(`
      SELECT
        o.row_id AS order_id,
        o.order_status,
        o.order_date,

        s.supplier_name,

        ch.row_id AS chalan_id,
        ch.dispatch_date,
        ch.transport_details,

        oi.sweet_id,
        sw.sweet_name,
        oi.quantity

      FROM ${orderTable} o
      LEFT JOIN ${supplierTable} s
        ON s.row_id = o.supplier_id
      LEFT JOIN ${chalanTable} ch
        ON ch.order_id = o.row_id
      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id
      LEFT JOIN ${sweetTable} sw
        ON sw.row_id = oi.sweet_id

      WHERE o.row_id = '${order_id.trim()}'
    `);

    if (!result.data || result.data.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order not found",
      });
    }

    const response = {
      order_id: result.data[0].order_id,
      order_status: result.data[0].order_status,
      order_date: result.data[0].order_date,
      supplier_name: result.data[0].supplier_name,
      chalan: {
        chalan_id: result.data[0].chalan_id,
        dispatch_date: result.data[0].dispatch_date,
        transport_details: result.data[0].transport_details,
      },
      items: [],
    };

    for (let row of result.data) {
      if (row.sweet_id) {
        response.items.push({
          sweet_id: row.sweet_id,
          sweet_name: row.sweet_name,
          quantity: row.quantity,
        });
      }
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Dispatch tracked successfully",
      data: response,
    });
  } catch (error) {
    console.log("trackDispatch error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function createReturn(req, res) {

//   const tablename = schema + ".returns";

//   const order_id = req.data.order_id;
//   const sweet_id = req.data.sweet_id;
//   const quantity = req.data.quantity;
//   const reason = req.data.reason || "";

//   if (!order_id || !sweet_id || !quantity) {
//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Order, Sweet and Quantity required"
//     });
//   }

//   const columns = {
//     row_id: libFunc.randomid(),
//     order_id: order_id.trim(),
//     sweet_id: sweet_id.trim(),
//     quantity: quantity,
//     reason: reason.trim()
//   };

//   const resp = await db_query.addData(tablename, columns);

//   return libFunc.sendResponse(res, resp);
// }

// async function createExpiryLog(req, res) {

//   const tablename = schema + ".expiry_logs";

//   const counter_id = req.data.counter_id;
//   const sweet_id = req.data.sweet_id;
//   const quantity = req.data.quantity;
//   const reason = req.data.reason || "Expired";

//   if (!counter_id || !sweet_id || !quantity) {
//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Counter, Sweet and Quantity required"
//     });
//   }

//   const columns = {
//     row_id: libFunc.randomid(),
//     counter_id: counter_id.trim(),
//     sweet_id: sweet_id.trim(),
//     quantity: quantity,
//     reason: reason.trim()
//   };

//   const resp = await db_query.addData(tablename, columns);

//   return libFunc.sendResponse(res, resp);
// }

// async function fetchOrders(req, res) {

//   const query = `
//     SELECT
//       o.row_id,
//       o.order_status,
//       o.order_date,
//       c.counter_name,
//       s.supplier_name
//     FROM ${schema}.orders o
//     LEFT JOIN ${schema}.counters c
//       ON c.row_id = o.counter_id
//     LEFT JOIN ${schema}.suppliers s
//       ON s.row_id = o.supplier_id
//     ORDER BY o.order_date DESC
//   `;

//   const result = await db_query.runQuery(query);

//   return libFunc.sendResponse(res, {
//     status: 0,
//     data: result.rows
//   });
// }

var fs = require("fs");

async function downloadOrderPDF(req, res) {
  try {
    const { order_id } = req.data || {};

    if (!order_id) {
      return res.status(400).send("Order ID required");
    }

    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";
    const supplierTable = schema + ".suppliers";
    const counterTable = schema + ".counters";
    const shopTable = schema + ".shops";

    const safeOrderId = order_id.trim().replaceAll("'", "`");

    // ==============================
    // FETCH ORDER DATA
    // ==============================

    const result = await db_query.customQuery(`
      SELECT
        o.row_id AS order_id,
        o.order_date,
        o.order_status,

        -- Supplier
        sup.row_id AS supplier_id,
        sup.supplier_name,
        sup.phone AS supplier_phone,
        sup.email AS supplier_email,
        sup.address AS supplier_address,

        -- Shop
        sh.row_id AS shop_id,
        sh.shop_name,
        sh.address AS shop_address,
        sh.city,
        sh.state,
        sh.pincode,
        sh.phone AS shop_phone,

        -- Order Item
        oi.row_id AS order_item_id,
        oi.request_id,
        oi.quantity,
        oi.supplied_quantity,
        oi.item_status,
        oi.reject_reason,

        -- Sweet
        sw.row_id AS sweet_id,
        sw.sweet_name,
        sw.unit,
        sw.price,

        -- Counter
        c.row_id AS counter_id,
        c.counter_name,
        c.location

      FROM ${orderTable} o

      LEFT JOIN ${supplierTable} sup
        ON sup.row_id = o.supplier_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id

      LEFT JOIN ${sweetTable} sw
        ON sw.row_id = oi.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = oi.counter_id

      WHERE o.row_id = '${safeOrderId}'

      ORDER BY oi.cr_on ASC
    `);

    if (!result.data || result.data.length === 0) {
      return res.status(404).send("Order not found");
    }

    const data = result.data;
    const order = data[0];

    // ==============================
    // PDF FOLDER
    // ==============================

    const orgFolder = path.join("./public/uploads", "ShopMedia");

    if (!fs.existsSync(orgFolder)) {
      fs.mkdirSync(orgFolder, {
        recursive: true,
      });
    }

    // ==============================
    // FILE
    // ==============================

    const fileName = `Report_${Date.now()}.pdf`;

    const filePath = path.join(orgFolder, fileName);

    // ==============================
    // CREATE PDF
    // ==============================

    const doc = new PDFDocument({
      margin: 40,
      size: "A4",
    });

    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename=order_${order_id}.pdf`,
    );

    doc.pipe(fs.createWriteStream(filePath));

    // ==============================
    // HEADER
    // ==============================

    doc.fontSize(18).fillColor("#2c3e50").text("PURCHASE ORDER", {
      align: "center",
    });

    doc.moveDown(0.5);

    doc.moveTo(40, doc.y).lineTo(550, doc.y).stroke();

    doc.moveDown();

    // ==============================
    // ORDER INFO
    // ==============================

    doc.fontSize(11).fillColor("#000");

    doc.text(`Order ID: ${order.order_id}`);

    doc.text(
      `Date: ${
        order.order_date ? new Date(order.order_date).toLocaleDateString() : "-"
      }`,
    );

    doc.text(`Status: ${order.order_status || "-"}`);

    doc.moveDown();

    // ==============================
    // SHOP DETAILS
    // ==============================

    doc.fontSize(12).fillColor("#34495e").text("Shop Details", {
      underline: true,
    });

    doc.moveDown(0.3);

    doc.fontSize(10).fillColor("#000");

    doc.text(`Name: ${order.shop_name || "-"}`);

    doc.text(`Address: ${order.shop_address || "-"}`);

    doc.text(`City: ${order.city || "-"}`);

    doc.text(`State: ${order.state || "-"}`);

    doc.text(`Pincode: ${order.pincode || "-"}`);

    doc.text(`Phone: ${order.shop_phone || "-"}`);

    doc.moveDown();

    // ==============================
    // SUPPLIER DETAILS
    // ==============================

    doc.fontSize(12).fillColor("#34495e").text("Supplier Details", {
      underline: true,
    });

    doc.moveDown(0.3);

    doc.fontSize(10).fillColor("#000");

    doc.text(`Name: ${order.supplier_name || "-"}`);

    doc.text(`Phone: ${order.supplier_phone || "-"}`);

    doc.text(`Email: ${order.supplier_email || "-"}`);

    doc.text(`Address: ${order.supplier_address || "-"}`);

    doc.moveDown();

    // ==============================
    // ITEMS
    // ==============================

    doc.fontSize(12).fillColor("#000").text("Order Items", {
      underline: true,
    });

    doc.moveDown(0.5);

    const col1 = 45; // Sweet
    const col2 = 210; // Counter
    const col3 = 350; // Requested
    const col4 = 420; // Supplied
    const col5 = 490; // Unit

    let tableTop = doc.y;

    // ==============================
    // TABLE HEADER
    // ==============================

    doc.rect(40, tableTop, 515, 22).fill("#f2f2f2");

    doc.fillColor("#000").fontSize(9);

    doc.text("Sweet", col1, tableTop + 6);

    doc.text("Counter", col2, tableTop + 6);

    doc.text("Requested", col3, tableTop + 6);

    doc.text("Supplied", col4, tableTop + 6);

    doc.text("Unit", col5, tableTop + 6);

    let y = tableTop + 28;

    // ==============================
    // TABLE ROWS
    // ==============================

    data.forEach((item, index) => {
      // Prevent rows from going outside page
      if (y > 750) {
        doc.addPage();
        y = 50;
      }

      if (index % 2 === 0) {
        doc.rect(40, y - 3, 515, 22).fill("#fafafa");
      }

      doc.fillColor("#000").fontSize(8);

      doc.text(item.sweet_name || "-", col1, y, {
        width: 155,
      });

      doc.text(item.counter_name || "-", col2, y, {
        width: 130,
      });

      doc.text(Number(item.quantity || 0).toString(), col3, y);

      doc.text(Number(item.supplied_quantity || 0).toString(), col4, y);

      doc.text(item.unit || "-", col5, y);

      y += 22;
    });

    // ==============================
    // SUMMARY
    // ==============================

    doc.moveDown(2);

    const totalRequested = data.reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0,
    );

    const totalSupplied = data.reduce(
      (sum, item) => sum + Number(item.supplied_quantity || 0),
      0,
    );

    doc.fontSize(10).fillColor("#000");

    doc.text(`Total Requested Quantity: ${totalRequested}`);

    doc.text(`Total Supplied Quantity: ${totalSupplied}`);

    doc.moveDown();

    // ==============================
    // FOOTER
    // ==============================

    doc
      .fontSize(9)
      .fillColor("gray")
      .text("This is a system generated document.", {
        align: "center",
      });

    doc.end();

    // ==============================
    // FILE URL
    // ==============================

    const fileUrl = `uploads/ShopMedia/${fileName}`;

    const serverUrl = "https://stock-mangments.onrender.com/";

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "PDF generated successfully",
      filePath: serverUrl + fileUrl,
    });
  } catch (error) {
    console.log("downloadOrderPDF error:", error);

    return res.status(500).send("Error generating PDF");
  }
}

// async function downloadChalanPDF(req, res) {
//   try {
//     const { chalan_id } = req.data;

//     const chalanTable = schema + ".chalans";
//     const orderTable = schema + ".orders";
//     const supplierTable = schema + ".suppliers";
//     const shopTable = schema + ".shops";
//     const itemTable = schema + ".order_items";
//     const sweetTable = schema + ".sweets";

//     // ================= QUERY =================
//     const result = await db_query.customQuery(`
//       SELECT
//         ch.row_id AS chalan_id,
//         ch.dispatch_date,
//         ch.transport_details,

//         o.row_id AS order_id,

//         s.supplier_name,
//         s.phone AS supplier_phone,
//         s.address AS supplier_address,

//         sh.shop_name,
//         sh.city,
//         sh.state,
//         sh.address AS shop_address,
//         sh.phone AS shop_phone,

//         oi.supplied_quantity,
//         sw.sweet_name,
//         sw.unit,

//         COALESCE(c.counter_name, 'Default Counter') AS counter_name,
//         COALESCE(cat.category_name, 'Others') AS category_name

//       FROM ${chalanTable} ch
//       LEFT JOIN ${orderTable} o ON o.row_id = ch.order_id
//       LEFT JOIN ${supplierTable} s ON s.row_id = ch.supplier_id
//       LEFT JOIN ${shopTable} sh ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id
//         AND oi.item_status = 'ACCEPTED'

//       LEFT JOIN ${sweetTable} sw ON sw.row_id = oi.sweet_id
//       LEFT JOIN ${schema}.categories cat ON cat.row_id = sw.category_id
//       LEFT JOIN ${schema}.counters c ON c.row_id = oi.counter_id

//       WHERE ch.row_id = '${chalan_id}'
//       AND oi.sweet_id IS NOT NULL
//     `);

//     if (!result.data?.length) {
//       return res.status(404).send("No accepted items found");
//     }

//     const data = result.data;

//     // ================= GROUPING =================
//     const groupedData = {};

//     data.forEach((item) => {
//       const counter = item.counter_name || "Default Counter";
//       const category = item.category_name || "Others";

//       if (!groupedData[counter]) groupedData[counter] = {};
//       if (!groupedData[counter][category]) groupedData[counter][category] = [];

//       groupedData[counter][category].push(item);
//     });

//     // ================= FILE SETUP =================
//     const BASE_UPLOAD_PATH = "./public/uploads";
//     const folder = path.join(BASE_UPLOAD_PATH, "ShopMedia");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, { recursive: true });
//     }

//     const fileName = `Chalan_${Date.now()}.pdf`;
//     const filePath = path.join(folder, fileName);

//     const doc = new PDFDocument({ margin: 40 });
//     doc.pipe(fs.createWriteStream(filePath));

//     // ================= HEADER =================
//     doc
//       .fontSize(18)
//       .fillColor("#2c3e50")
//       .text("DISPATCH CHALAN", { align: "center" });

//     doc.moveDown(0.5);
//     doc.moveTo(40, doc.y).lineTo(550, doc.y).stroke();
//     doc.moveDown();

//     // ================= BASIC INFO =================
//     doc.fontSize(11).fillColor("#000");

//     doc.text(`Chalan ID: ${data[0].chalan_id}`);
//     doc.text(`Order ID: ${data[0].order_id}`);
//     doc.text(
//       `Dispatch Date: ${
//         data[0].dispatch_date
//           ? new Date(data[0].dispatch_date).toLocaleDateString()
//           : "-"
//       }`,
//     );

//     doc.moveDown();

//     // ================= SUPPLIER =================
//     doc
//       .fontSize(12)
//       .fillColor("#34495e")
//       .text("Supplier Details", { underline: true });
//     doc.moveDown(0.3).fontSize(10);

//     doc.text(`Name: ${data[0].supplier_name || "-"}`);
//     doc.text(`Phone: ${data[0].supplier_phone || "-"}`);
//     doc.text(`Address: ${data[0].supplier_address || "-"}`);

//     doc.moveDown();

//     // ================= SHOP =================
//     doc
//       .fontSize(12)
//       .fillColor("#34495e")
//       .text("Shop Details", { underline: true });
//     doc.moveDown(0.3).fontSize(10);

//     doc.text(`Shop Name: ${data[0].shop_name || "-"}`);
//     doc.text(`Phone: ${data[0].shop_phone || "-"}`);
//     doc.text(`Address: ${data[0].shop_address || "-"}`);
//     doc.text(`City: ${data[0].city || "-"}, ${data[0].state || "-"}`);

//     doc.moveDown();

//     // ================= TRANSPORT =================
//     doc
//       .fontSize(12)
//       .fillColor("#34495e")
//       .text("Transport Details", { underline: true });
//     doc.moveDown(0.3).fontSize(10);

//     doc.text(`${data[0].transport_details || "-"}`);

//     doc.moveDown();

//     // ================= ITEMS =================
//     doc.fontSize(12).fillColor("#000").text("Items", { underline: true });
//     doc.moveDown();

//     const startX = 40;
//     const colWidths = { name: 260, qty: 100, unit: 80 };
//     const rowHeight = 20;

//     for (let counter in groupedData) {
//       doc
//         .fontSize(11)
//         .fillColor("#2980b9")
//         .font("Helvetica-Bold")
//         .text(`Counter: ${counter}`);
//       doc.moveDown(0.3);

//       for (let category in groupedData[counter]) {
//         doc
//           .fontSize(10)
//           .fillColor("#8e44ad")
//           .font("Helvetica-Bold")
//           .text(`Category: ${category}`);
//         doc.moveDown(0.3);

//         let y = doc.y;

//         // Header Row
//         doc.rect(startX, y, 500, rowHeight).fill("#f2f2f2");

//         doc.fillColor("#000").fontSize(9).font("Helvetica-Bold");

//         doc.text("Sweet Name", startX + 5, y + 5, {
//           width: colWidths.name,
//         });

//         doc.text("Qty", startX + colWidths.name, y + 5, {
//           width: colWidths.qty,
//           align: "center",
//         });

//         doc.text("Unit", startX + colWidths.name + colWidths.qty, y + 5, {
//           width: colWidths.unit,
//           align: "center",
//         });

//         y += rowHeight;
//         let total = 0;

//         // Items
//         groupedData[counter][category].forEach((item, index) => {
//           const qty = Number(item.supplied_quantity || 0);
//           total += qty;

//           if (index % 2 === 0) {
//             doc.rect(startX, y, 500, rowHeight).fill("#fafafa");
//           }

//           doc.fillColor("#000").fontSize(9).font("Helvetica");

//           doc.text(item.sweet_name || "-", startX + 5, y + 5, {
//             width: colWidths.name,
//           });

//           doc.text(qty.toString(), startX + colWidths.name, y + 5, {
//             width: colWidths.qty,
//             align: "center",
//           });

//           doc.text(
//             item.unit || "-",
//             startX + colWidths.name + colWidths.qty,
//             y + 5,
//             {
//               width: colWidths.unit,
//               align: "center",
//             },
//           );

//           y += rowHeight;
//         });

//         // Total Row
//         doc.rect(startX, y, 500, rowHeight).fill("#e8f8f5");

//         doc.fillColor("#000").fontSize(10).font("Helvetica-Bold");

//         doc.text("Total", startX + 5, y + 5, {
//           width: colWidths.name,
//         });

//         doc.text(total.toString(), startX + colWidths.name, y + 5, {
//           width: colWidths.qty,
//           align: "center",
//         });

//         doc.moveDown(2);
//       }

//       doc.moveDown();
//     }

//     // ================= FOOTER =================
//     doc.moveDown(2);
//     doc
//       .fontSize(9)
//       .fillColor("gray")
//       .text("This is a system generated document.", { align: "center" });

//     doc.end();

//     // ================= RESPONSE =================
//     const fileUrl = `/uploads/ShopMedia/${fileName}`;
//     const serverUrl = "https://api.joswee.cloud";

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "PDF generated successfully",
//       filePath: serverUrl + fileUrl,
//     });
//   } catch (error) {
//     console.log("downloadChalanPDF error:", error);
//     return res.status(500).send("Error generating PDF");
//   }
// }

// old
// async function downloadChalanPDF(req, res) {
//   try {
//     const { chalan_id } = req.data || {};

//     if (!chalan_id) {
//       return res.status(400).send("Chalan ID required");
//     }

//     const chalanTable = schema + ".chalans";
//     const orderTable = schema + ".orders";
//     const supplierTable = schema + ".suppliers";
//     const shopTable = schema + ".shops";
//     const itemTable = schema + ".order_items";
//     const sweetTable = schema + ".sweets";
//     const categoryTable = schema + ".categories";
//     const counterTable = schema + ".counters";

//     const safeChalanId = chalan_id.trim().replaceAll("'", "`");

//     // ================= QUERY =================

//     const result = await db_query.customQuery(`
//       SELECT

//         -- Chalan
//         ch.id AS chalan_serial_id,
//         ch.row_id AS chalan_id,
//         ch.dispatch_date,
//         ch.transport_details,
//         ch.verification_code,
//         ch.is_verified,

//         -- Order
//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,

//         -- Supplier
//         sup.row_id AS supplier_id,
//         sup.supplier_name,
//         sup.phone AS supplier_phone,
//         sup.address AS supplier_address,

//         -- Shop
//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.city,
//         sh.state,
//         sh.address AS shop_address,
//         sh.phone AS shop_phone,

//         -- Order Item
//         oi.row_id AS order_item_id,
//         oi.request_id,
//         oi.sweet_id,
//         oi.counter_id,
//         oi.quantity AS ordered_quantity,
//         oi.supplied_quantity,
//         oi.item_status,

//         -- Sweet
//         sw.sweet_name,
//         sw.unit,

//         -- Category
//         cat.row_id AS category_id,
//         cat.category_name,

//         -- Counter
//         c.counter_name,
//         c.location AS counter_location

//       FROM ${chalanTable} ch

//       INNER JOIN ${orderTable} o
//         ON o.row_id = ch.order_id

//       LEFT JOIN ${supplierTable} sup
//         ON sup.row_id = ch.supplier_id

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       INNER JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id
//         AND oi.item_status IN ('ACCEPTED', 'PARTIAL')
//         AND oi.supplied_quantity > 0

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       WHERE ch.row_id = '${safeChalanId}'

//       ORDER BY
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     if (!result.data?.length) {
//       return res
//         .status(404)
//         .send("Chalan not found or no accepted supplied items found");
//     }

//     const data = result.data;
//     const firstRow = data[0];

//     // ================= DISPLAY IDS =================

//     const chalanDisplayId = `CHL-${String(firstRow.chalan_serial_id).padStart(6, "0")}`;

//     const orderDisplayId = `ORD-${String(firstRow.order_serial_id).padStart(6, "0")}`;

//     // ================= GROUPING =================

//     const groupedData = {};

//     data.forEach((item) => {
//       const counter = item.counter_name || "Default Counter";

//       const category = item.category_name || "Others";

//       if (!groupedData[counter]) {
//         groupedData[counter] = {};
//       }

//       if (!groupedData[counter][category]) {
//         groupedData[counter][category] = [];
//       }

//       groupedData[counter][category].push(item);
//     });

//     // ================= FILE SETUP =================
//     // const BASE_UPLOAD_PATH = "./public/uploads";
//     const BASE_UPLOAD_PATH = "/home/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "ShopMedia");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `Chalan_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     const doc = new PDFDocument({
//       margin: 40,
//       size: "A4",
//     });

//     doc.pipe(fs.createWriteStream(filePath));

//     const startX = 40;

//     const colWidths = {
//       name: 230,
//       qty: 90,
//       unit: 70,
//       status: 90,
//     };

//     const rowHeight = 20;

//     let isFirstPage = true;

//     // ================= COUNTER LOOP =================

//     for (const counter of Object.keys(groupedData)) {
//       if (!isFirstPage) {
//         doc.addPage();
//       }

//       isFirstPage = false;

//       // ================= HEADER =================

//       doc
//         .fontSize(16)
//         .fillColor("#2c3e50")
//         .font("Helvetica-Bold")
//         .text("DISPATCH CHALAN", {
//           align: "center",
//         });

//       doc.moveDown(0.5);

//       doc.moveTo(40, doc.y).lineTo(550, doc.y).stroke();

//       doc.moveDown();

//       // ================= BASIC INFO =================

//       doc.fontSize(10).fillColor("#000").font("Helvetica");

//       doc.text(`Chalan ID: ${chalanDisplayId}`);

//       doc.text(`Order ID: ${orderDisplayId}`);

//       doc
//         .font("Helvetica-Bold")
//         .text(`Verification Code: ${firstRow.verification_code || "-"}`)
//         .font("Helvetica");

//       doc.text(
//         `Dispatch Date: ${
//           firstRow.dispatch_date
//             ? new Date(firstRow.dispatch_date).toLocaleDateString()
//             : "-"
//         }`,
//       );

//       doc.text(
//         `Chalan Status: ${
//           firstRow.is_verified ? "VERIFIED" : "PENDING VERIFICATION"
//         }`,
//       );

//       doc.moveDown();

//       // ================= SUPPLIER =================

//       doc
//         .fontSize(11)
//         .fillColor("#34495e")
//         .font("Helvetica-Bold")
//         .text("Supplier Details", {
//           underline: true,
//         });

//       doc.moveDown(0.3).fontSize(10).font("Helvetica").fillColor("#000");

//       doc.text(`Name: ${firstRow.supplier_name || "-"}`);

//       doc.text(`Phone: ${firstRow.supplier_phone || "-"}`);

//       doc.text(`Address: ${firstRow.supplier_address || "-"}`);

//       doc.moveDown();

//       // ================= SHOP =================

//       doc
//         .fontSize(11)
//         .fillColor("#34495e")
//         .font("Helvetica-Bold")
//         .text("Shop Details", {
//           underline: true,
//         });

//       doc.moveDown(0.3).fontSize(10).font("Helvetica").fillColor("#000");

//       doc.text(`Shop Name: ${firstRow.shop_name || "-"}`);

//       doc.text(`Phone: ${firstRow.shop_phone || "-"}`);

//       doc.text(`Address: ${firstRow.shop_address || "-"}`);

//       doc.text(`City: ${firstRow.city || "-"}, ${firstRow.state || "-"}`);

//       doc.moveDown();

//       // ================= TRANSPORT =================

//       doc
//         .fontSize(11)
//         .fillColor("#34495e")
//         .font("Helvetica-Bold")
//         .text("Transport Details", {
//           underline: true,
//         });

//       doc.moveDown(0.3).fontSize(10).font("Helvetica").fillColor("#000");

//       doc.text(firstRow.transport_details || "-");

//       doc.moveDown();

//       // ================= COUNTER =================

//       const counterItems = Object.values(groupedData[counter]).flat();

//       const counterLocation = counterItems[0]?.counter_location;

//       doc
//         .fontSize(13)
//         .fillColor("#2980b9")
//         .font("Helvetica-Bold")
//         .text(`Counter: ${counter}`);

//       if (counterLocation) {
//         doc
//           .fontSize(9)
//           .fillColor("#555")
//           .font("Helvetica")
//           .text(`Location: ${counterLocation}`);
//       }

//       doc.moveDown(0.5);

//       // ================= CATEGORY LOOP =================

//       for (const category of Object.keys(groupedData[counter])) {
//         doc
//           .fontSize(11)
//           .fillColor("#8e44ad")
//           .font("Helvetica-Bold")
//           .text(`Category: ${category}`);

//         doc.moveDown(0.3);

//         let y = doc.y;

//         // ================= TABLE HEADER =================

//         doc.rect(startX, y, 500, rowHeight).fill("#f2f2f2");

//         doc.fillColor("#000").fontSize(9).font("Helvetica-Bold");

//         doc.text("Sweet Name", startX + 5, y + 5, {
//           width: colWidths.name,
//         });

//         doc.text("Qty", startX + colWidths.name, y + 5, {
//           width: colWidths.qty,
//           align: "center",
//         });

//         doc.text("Unit", startX + colWidths.name + colWidths.qty, y + 5, {
//           width: colWidths.unit,
//           align: "center",
//         });

//         doc.text(
//           "Status",
//           startX + colWidths.name + colWidths.qty + colWidths.unit,
//           y + 5,
//           {
//             width: colWidths.status,
//             align: "center",
//           },
//         );

//         y += rowHeight;

//         let total = 0;

//         // ================= ITEMS =================

//         groupedData[counter][category].forEach((item, index) => {
//           const qty = Number(item.supplied_quantity || 0);

//           total += qty;

//           if (index % 2 === 0) {
//             doc.rect(startX, y, 500, rowHeight).fill("#fafafa");
//           }

//           doc.fillColor("#000").fontSize(9).font("Helvetica");

//           doc.text(item.sweet_name || "-", startX + 5, y + 5, {
//             width: colWidths.name,
//           });

//           doc.text(qty.toString(), startX + colWidths.name, y + 5, {
//             width: colWidths.qty,
//             align: "center",
//           });

//           doc.text(
//             item.unit || "-",
//             startX + colWidths.name + colWidths.qty,
//             y + 5,
//             {
//               width: colWidths.unit,
//               align: "center",
//             },
//           );

//           doc.text(
//             item.item_status || "ACCEPTED",
//             startX + colWidths.name + colWidths.qty + colWidths.unit,
//             y + 5,
//             {
//               width: colWidths.status,
//               align: "center",
//             },
//           );

//           y += rowHeight;
//         });

//         // ================= TOTAL =================

//         doc.rect(startX, y, 500, rowHeight).fill("#e8f8f5");

//         doc.fillColor("#000").fontSize(10).font("Helvetica-Bold");

//         doc.text("Total", startX + 5, y + 5, {
//           width: colWidths.name,
//         });

//         doc.text(total.toString(), startX + colWidths.name, y + 5, {
//           width: colWidths.qty,
//           align: "center",
//         });

//         doc.moveDown(2);
//       }

//       // ================= FOOTER =================

//       doc.moveDown(2);

//       doc
//         .fontSize(9)
//         .fillColor("gray")
//         .font("Helvetica")
//         .text("This is a system generated document.", {
//           align: "center",
//         });
//     }

//     // ================= END PDF =================

//     doc.end();

//     // ================= RESPONSE =================

//     const fileUrl = `/uploads/ShopMedia/${fileName}`;

//     const serverUrl = "https://api.joswee.cloud";

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "PDF generated successfully",
//       filePath: serverUrl + fileUrl,
//     });
//   } catch (error) {
//     console.log("downloadChalanPDF error:", error);

//     return res.status(500).send("Error generating PDF");
//   }
// }

// a5
// async function downloadChalanPDF(req, res) {
//   try {
//     const { chalan_id } = req.data || {};

//     if (!chalan_id) {
//       return res.status(400).send("Chalan ID required");
//     }

//     // =====================================================
//     // TABLES
//     // =====================================================

//     const chalanTable = schema + ".chalans";
//     const orderTable = schema + ".orders";
//     const supplierTable = schema + ".suppliers";
//     const shopTable = schema + ".shops";
//     const itemTable = schema + ".order_items";
//     const sweetTable = schema + ".sweets";
//     const categoryTable = schema + ".categories";
//     const counterTable = schema + ".counters";

//     const safeChalanId = chalan_id.trim().replaceAll("'", "''");

//     // =====================================================
//     // QUERY
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         -- =================================================
//         -- CHALAN
//         -- =================================================

//         ch.id AS chalan_serial_id,
//         ch.row_id AS chalan_id,
//         ch.dispatch_date,
//         ch.transport_details,
//         ch.verification_code,
//         ch.is_verified,

//         -- =================================================
//         -- ORDER
//         -- =================================================

//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,

//         -- =================================================
//         -- SUPPLIER
//         -- =================================================

//         sup.row_id AS supplier_id,
//         sup.supplier_name,
//         sup.phone AS supplier_phone,
//         sup.address AS supplier_address,

//         -- =================================================
//         -- SHOP
//         -- =================================================

//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.city,
//         sh.state,
//         sh.address AS shop_address,
//         sh.phone AS shop_phone,

//         -- =================================================
//         -- ORDER ITEM
//         -- =================================================

//         oi.row_id AS order_item_id,
//         oi.request_id,
//         oi.sweet_id,
//         oi.counter_id,
//         oi.quantity AS ordered_quantity,
//         oi.supplied_quantity,
//         oi.item_status,

//         -- =================================================
//         -- SWEET
//         -- =================================================

//         sw.sweet_name,
//         sw.unit,

//         -- =================================================
//         -- CATEGORY
//         -- =================================================

//         cat.row_id AS category_id,
//         cat.category_name,

//         -- =================================================
//         -- COUNTER
//         -- =================================================

//         c.counter_name,
//         c.location AS counter_location

//       FROM ${chalanTable} ch

//       INNER JOIN ${orderTable} o
//         ON o.row_id = ch.order_id

//       LEFT JOIN ${supplierTable} sup
//         ON sup.row_id = ch.supplier_id

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       INNER JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id
//         AND oi.item_status IN ('ACCEPTED', 'PARTIAL')
//         AND oi.supplied_quantity > 0

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       WHERE ch.row_id = '${safeChalanId}'

//       ORDER BY
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     // =====================================================
//     // VALIDATION
//     // =====================================================

//     if (!result.data?.length) {
//       return res
//         .status(404)
//         .send("Chalan not found or no accepted supplied items found");
//     }

//     const data = result.data;
//     const firstRow = data[0];

//     // =====================================================
//     // DISPLAY IDS
//     // =====================================================

//     const chalanDisplayId = `CHL-${String(firstRow.chalan_serial_id).padStart(
//       6,
//       "0",
//     )}`;

//     const orderDisplayId = `ORD-${String(firstRow.order_serial_id).padStart(
//       6,
//       "0",
//     )}`;

//     // =====================================================
//     // GROUP DATA
//     //
//     // Counter
//     //   -> Category
//     //      -> Items
//     // =====================================================

//     const groupedData = {};

//     data.forEach((item) => {
//       const counter = item.counter_name || "Default Counter";

//       const category = item.category_name || "Others";

//       if (!groupedData[counter]) {
//         groupedData[counter] = {};
//       }

//       if (!groupedData[counter][category]) {
//         groupedData[counter][category] = [];
//       }

//       groupedData[counter][category].push(item);
//     });

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "/home/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "ShopMedia");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `Chalan_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     // =====================================================
//     // LOGO
//     // =====================================================

//     const LOGO_PATH = "/home/uploads/ShopMedia/1789809020026_logo.jpg";

//     // =====================================================
//     // A5 PAGE
//     // =====================================================

//     const PAGE_WIDTH = 419.53;
//     const PAGE_HEIGHT = 595.28;

//     const MARGIN = 20;

//     const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

//     // Safe bottom area
//     const SAFE_BOTTOM = PAGE_HEIGHT - MARGIN - 15;

//     const doc = new PDFDocument({
//       size: "A5",
//       margin: MARGIN,
//       autoFirstPage: true,
//       bufferPages: false,
//     });

//     doc.pipe(fs.createWriteStream(filePath));

//     // =====================================================
//     // COLORS
//     // =====================================================

//     const PRIMARY = "#1F2937";
//     const SECONDARY = "#6B7280";

//     const BORDER = "#D1D5DB";

//     const LIGHT = "#F3F4F6";
//     const LIGHTER = "#F9FAFB";

//     const WHITE = "#FFFFFF";

//     const GREEN = "#047857";
//     const GREEN_LIGHT = "#ECFDF5";

//     const ORANGE = "#C2410C";
//     const ORANGE_LIGHT = "#FFF7ED";

//     // =====================================================
//     // TABLE COLUMNS
//     // =====================================================

//     const tableColumns = {
//       sr: 22,
//       sweet: 143,
//       ordered: 48,
//       supplied: 52,
//       unit: 42,
//       status: 52,
//     };

//     const tableWidth =
//       tableColumns.sr +
//       tableColumns.sweet +
//       tableColumns.ordered +
//       tableColumns.supplied +
//       tableColumns.unit +
//       tableColumns.status;

//     // =====================================================
//     // HELPERS
//     // =====================================================

//     const formatDate = (value) => {
//       if (!value) return "-";

//       const date = new Date(value);

//       if (Number.isNaN(date.getTime())) {
//         return "-";
//       }

//       return date.toLocaleDateString("en-IN");
//     };

//     const formatNumber = (value) => {
//       const number = Number(value || 0);

//       if (!Number.isFinite(number)) {
//         return "0";
//       }

//       return Number.isInteger(number)
//         ? String(number)
//         : number.toFixed(2).replace(/\.?0+$/, "");
//     };

//     const drawCircularLogo = (x, y, size) => {
//       if (!fs.existsSync(LOGO_PATH)) {
//         return;
//       }

//       try {
//         doc.save();

//         doc.circle(x + size / 2, y + size / 2, size / 2).clip();

//         doc.image(LOGO_PATH, x, y, {
//           width: size,
//           height: size,
//         });

//         doc.restore();

//         doc
//           .circle(x + size / 2, y + size / 2, size / 2)
//           .lineWidth(0.7)
//           .stroke(BORDER);
//       } catch (error) {
//         console.log("Logo error:", error);
//       }
//     };

//     // =====================================================
//     // CONTINUATION PAGE HEADER
//     // =====================================================

//     const drawContinuationHeader = () => {
//       const logoSize = 28;

//       drawCircularLogo(MARGIN, 12, logoSize);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(10)
//         .fillColor(PRIMARY)
//         .text("DISPATCH CHALAN", MARGIN + 36, 15);

//       doc
//         .font("Helvetica")
//         .fontSize(5.5)
//         .fillColor(SECONDARY)
//         .text(`${chalanDisplayId}  •  ${orderDisplayId}`, MARGIN + 36, 29, {
//           width: CONTENT_WIDTH - 36,
//         });

//       doc
//         .moveTo(MARGIN, 48)
//         .lineTo(PAGE_WIDTH - MARGIN, 48)
//         .lineWidth(0.6)
//         .stroke(BORDER);

//       return 60;
//     };

//     // =====================================================
//     // ADD NEW PAGE
//     // =====================================================

//     const addNewPage = () => {
//       doc.addPage({
//         size: "A5",
//         margin: MARGIN,
//       });

//       return drawContinuationHeader();
//     };

//     // =====================================================
//     // FIRST PAGE HEADER
//     // =====================================================

//     const drawHeader = () => {
//       const logoSize = 42;

//       drawCircularLogo(MARGIN, 14, logoSize);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(15)
//         .fillColor(PRIMARY)
//         .text("DISPATCH CHALAN", MARGIN, 21, {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc
//         .font("Helvetica")
//         .fontSize(6)
//         .fillColor(SECONDARY)
//         .text("GOODS DISPATCH DOCUMENT", MARGIN, 40, {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc
//         .moveTo(MARGIN, 65)
//         .lineTo(PAGE_WIDTH - MARGIN, 65)
//         .lineWidth(0.8)
//         .stroke(PRIMARY);
//     };

//     // =====================================================
//     // BASIC INFORMATION
//     // =====================================================

//     const drawBasicInfo = () => {
//       const top = 75;

//       const headerHeight = 20;

//       const valueHeight = 24;

//       // Header

//       doc
//         .roundedRect(MARGIN, top, CONTENT_WIDTH, headerHeight, 3)
//         .fill(PRIMARY);

//       doc.font("Helvetica-Bold").fontSize(5.8).fillColor(WHITE);

//       doc.text("CHALAN ID", MARGIN + 7, top + 6);

//       doc.text("ORDER ID", MARGIN + 100, top + 6);

//       doc.text("DISPATCH DATE", MARGIN + 198, top + 6);

//       doc.text("STATUS", MARGIN + 308, top + 6);

//       // Value row

//       doc
//         .roundedRect(MARGIN, top + headerHeight, CONTENT_WIDTH, valueHeight, 3)
//         .fill(LIGHTER);

//       // Chalan ID

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(PRIMARY)
//         .text(chalanDisplayId, MARGIN + 7, top + headerHeight + 8, {
//           width: 80,
//           ellipsis: true,
//         });

//       // Order ID

//       doc.text(orderDisplayId, MARGIN + 100, top + headerHeight + 8, {
//         width: 80,
//         ellipsis: true,
//       });

//       // Date

//       doc
//         .font("Helvetica")
//         .text(
//           formatDate(firstRow.dispatch_date),
//           MARGIN + 198,
//           top + headerHeight + 8,
//           {
//             width: 90,
//             ellipsis: true,
//           },
//         );

//       // Status

//       const status = firstRow.is_verified ? "VERIFIED" : "PENDING";

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.5)
//         .fillColor(firstRow.is_verified ? GREEN : ORANGE)
//         .text(status, MARGIN + 308, top + headerHeight + 8, {
//           width: 60,
//           align: "center",
//         });

//       return top + headerHeight + valueHeight;
//     };

//     // =====================================================
//     // PARTY INFORMATION
//     // =====================================================

//     const drawPartyInfo = (top) => {
//       const gap = 8;

//       const boxWidth = (CONTENT_WIDTH - gap) / 2;

//       const rightX = MARGIN + boxWidth + gap;

//       const boxHeight = 74;

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7.5)
//         .fillColor(PRIMARY)
//         .text("PARTY DETAILS", MARGIN, top + 7);

//       const boxTop = top + 20;

//       // Supplier

//       doc
//         .roundedRect(MARGIN, boxTop, boxWidth, boxHeight, 4)
//         .fillAndStroke("#FAFAFA", BORDER);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6)
//         .fillColor(SECONDARY)
//         .text("FROM / SUPPLIER", MARGIN + 8, boxTop + 8);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(PRIMARY)
//         .text(firstRow.supplier_name || "-", MARGIN + 8, boxTop + 21, {
//           width: boxWidth - 16,
//           ellipsis: true,
//         });

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text(
//           `Phone: ${firstRow.supplier_phone || "-"}`,
//           MARGIN + 8,
//           boxTop + 36,
//           {
//             width: boxWidth - 16,
//             ellipsis: true,
//           },
//         );

//       doc.text(
//         `Address: ${firstRow.supplier_address || "-"}`,
//         MARGIN + 8,
//         boxTop + 49,
//         {
//           width: boxWidth - 16,
//           ellipsis: true,
//         },
//       );

//       // Deliver To

//       doc
//         .roundedRect(rightX, boxTop, boxWidth, boxHeight, 4)
//         .fillAndStroke("#FAFAFA", BORDER);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6)
//         .fillColor(SECONDARY)
//         .text("DELIVER TO / SHOP", rightX + 8, boxTop + 8);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(PRIMARY)
//         .text(firstRow.shop_name || "-", rightX + 8, boxTop + 21, {
//           width: boxWidth - 16,
//           ellipsis: true,
//         });

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text(`Phone: ${firstRow.shop_phone || "-"}`, rightX + 8, boxTop + 36, {
//           width: boxWidth - 16,
//           ellipsis: true,
//         });

//       const address = [firstRow.shop_address, firstRow.city, firstRow.state]
//         .filter(Boolean)
//         .join(", ");

//       doc.text(`Address: ${address || "-"}`, rightX + 8, boxTop + 49, {
//         width: boxWidth - 16,
//         ellipsis: true,
//       });

//       return boxTop + boxHeight;
//     };

//     // =====================================================
//     // TRANSPORT + VERIFICATION
//     // =====================================================

//     const drawTransport = (top) => {
//       const boxHeight = 43;

//       doc
//         .roundedRect(MARGIN, top, CONTENT_WIDTH, boxHeight, 4)
//         .fillAndStroke(LIGHTER, BORDER);

//       // Transport

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text("TRANSPORT", MARGIN + 8, top + 8);

//       doc
//         .font("Helvetica")
//         .fontSize(6.2)
//         .fillColor(PRIMARY)
//         .text(firstRow.transport_details || "-", MARGIN + 62, top + 7, {
//           width: CONTENT_WIDTH - 70,
//           ellipsis: true,
//         });

//       // Verification

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text("VERIFICATION CODE", MARGIN + 8, top + 25);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.2)
//         .fillColor(PRIMARY)
//         .text(firstRow.verification_code || "-", MARGIN + 90, top + 24, {
//           width: 120,
//           ellipsis: true,
//         });

//       return top + boxHeight;
//     };

//     // =====================================================
//     // TABLE HEADER
//     // =====================================================

//     const drawTableHeader = (y) => {
//       doc.roundedRect(MARGIN, y, tableWidth, 18, 2).fill(PRIMARY);

//       doc.font("Helvetica-Bold").fontSize(5.4).fillColor(WHITE);

//       let x = MARGIN;

//       // #

//       doc.text("#", x, y + 6, {
//         width: tableColumns.sr,
//         align: "center",
//       });

//       x += tableColumns.sr;

//       // Sweet

//       doc.text("SWEET / ITEM", x + 4, y + 6, {
//         width: tableColumns.sweet - 8,
//       });

//       x += tableColumns.sweet;

//       // Ordered

//       doc.text("ORDERED", x, y + 6, {
//         width: tableColumns.ordered,
//         align: "center",
//       });

//       x += tableColumns.ordered;

//       // Supplied

//       doc.text("SUPPLIED", x, y + 6, {
//         width: tableColumns.supplied,
//         align: "center",
//       });

//       x += tableColumns.supplied;

//       // Unit

//       doc.text("UNIT", x, y + 6, {
//         width: tableColumns.unit,
//         align: "center",
//       });

//       x += tableColumns.unit;

//       // Status

//       doc.text("STATUS", x, y + 6, {
//         width: tableColumns.status,
//         align: "center",
//       });

//       return y + 18;
//     };

//     // =====================================================
//     // COUNTER HEADER
//     // =====================================================

//     const drawCounterHeader = (counter, location, counterTotal, y) => {
//       const height = 30;

//       doc.roundedRect(MARGIN, y, CONTENT_WIDTH, height, 5).fill(PRIMARY);

//       // Counter label

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(5.3)
//         .fillColor("#D1D5DB")
//         .text("COUNTER", MARGIN + 9, y + 6);

//       // Counter name

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(8.5)
//         .fillColor(WHITE)
//         .text(counter, MARGIN + 9, y + 14, {
//           width: 190,
//           ellipsis: true,
//         });

//       // Location

//       if (location) {
//         doc
//           .font("Helvetica")
//           .fontSize(5.2)
//           .fillColor("#D1D5DB")
//           .text(`Location: ${location}`, MARGIN + 205, y + 7, {
//             width: 90,
//             align: "right",
//             ellipsis: true,
//           });
//       }

//       // Supplied badge

//       doc
//         .roundedRect(MARGIN + CONTENT_WIDTH - 72, y + 5, 64, 20, 4)
//         .fill(WHITE);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(4.8)
//         .fillColor(SECONDARY)
//         .text("SUPPLIED", MARGIN + CONTENT_WIDTH - 68, y + 8, {
//           width: 56,
//           align: "center",
//         });

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.5)
//         .fillColor(PRIMARY)
//         .text(formatNumber(counterTotal), MARGIN + CONTENT_WIDTH - 68, y + 15, {
//           width: 56,
//           align: "center",
//         });

//       return y + height;
//     };

//     // =====================================================
//     // CATEGORY HEADER
//     // =====================================================

//     const drawCategoryHeader = (category, items, y, continued = false) => {
//       const height = 22;

//       doc.roundedRect(MARGIN, y, tableWidth, height, 3).fill(LIGHT);

//       // Accent

//       doc.roundedRect(MARGIN, y, 4, height, 2).fill(PRIMARY);

//       // Category

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.8)
//         .fillColor(PRIMARY)
//         .text(
//           `CATEGORY  •  ${category}${continued ? " (Continued)" : ""}`,
//           MARGIN + 10,
//           y + 7,
//           {
//             width: 230,
//             ellipsis: true,
//           },
//         );

//       // Item count

//       doc
//         .font("Helvetica")
//         .fontSize(5.3)
//         .fillColor(SECONDARY)
//         .text(
//           `${items.length} item${items.length === 1 ? "" : "s"}`,
//           MARGIN + tableWidth - 70,
//           y + 7,
//           {
//             width: 60,
//             align: "right",
//           },
//         );

//       return y + height;
//     };

//     // =====================================================
//     // CATEGORY TABLE
//     // =====================================================

//     const drawCategory = (category, items, startY) => {
//       let y = startY;

//       const categoryTotal = items.reduce(
//         (sum, item) => sum + Number(item.supplied_quantity || 0),
//         0,
//       );

//       // ---------------------------------------------------
//       // Category heading + table header + first row
//       // ---------------------------------------------------

//       if (y + 22 + 18 + 17 > SAFE_BOTTOM) {
//         y = addNewPage();
//       }

//       // Category header

//       y = drawCategoryHeader(category, items, y);

//       y += 4;

//       // Table header

//       y = drawTableHeader(y);

//       // ---------------------------------------------------
//       // Items
//       // ---------------------------------------------------

//       items.forEach((item, index) => {
//         const rowHeight = 17;

//         if (y + rowHeight > SAFE_BOTTOM) {
//           y = addNewPage();

//           y = drawCategoryHeader(category, items, y, true);

//           y += 4;

//           y = drawTableHeader(y);
//         }

//         const ordered = Number(item.ordered_quantity || 0);

//         const supplied = Number(item.supplied_quantity || 0);

//         // Alternating row

//         if (index % 2 === 0) {
//           doc.rect(MARGIN, y, tableWidth, rowHeight).fill("#FAFAFA");
//         }

//         // Bottom border

//         doc
//           .moveTo(MARGIN, y + rowHeight)
//           .lineTo(MARGIN + tableWidth, y + rowHeight)
//           .lineWidth(0.25)
//           .stroke(BORDER);

//         let x = MARGIN;

//         // Serial

//         doc
//           .font("Helvetica")
//           .fontSize(5.8)
//           .fillColor(SECONDARY)
//           .text(String(index + 1), x, y + 5, {
//             width: tableColumns.sr,
//             align: "center",
//           });

//         x += tableColumns.sr;

//         // Sweet

//         doc
//           .font("Helvetica-Bold")
//           .fontSize(5.9)
//           .fillColor(PRIMARY)
//           .text(item.sweet_name || "-", x + 4, y + 5, {
//             width: tableColumns.sweet - 8,
//             ellipsis: true,
//             lineBreak: false,
//           });

//         x += tableColumns.sweet;

//         // Ordered

//         doc
//           .font("Helvetica")
//           .fontSize(5.9)
//           .fillColor(PRIMARY)
//           .text(formatNumber(ordered), x, y + 5, {
//             width: tableColumns.ordered,
//             align: "center",
//           });

//         x += tableColumns.ordered;

//         // Supplied

//         doc
//           .font("Helvetica-Bold")
//           .fontSize(6)
//           .fillColor(PRIMARY)
//           .text(formatNumber(supplied), x, y + 5, {
//             width: tableColumns.supplied,
//             align: "center",
//           });

//         x += tableColumns.supplied;

//         // Unit

//         doc
//           .font("Helvetica")
//           .fontSize(5.5)
//           .fillColor(SECONDARY)
//           .text(item.unit || "-", x, y + 5, {
//             width: tableColumns.unit,
//             align: "center",
//             ellipsis: true,
//           });

//         x += tableColumns.unit;

//         // Status

//         const status = item.item_status || "ACCEPTED";

//         const isPartial = status === "PARTIAL";

//         doc
//           .roundedRect(x + 4, y + 3, tableColumns.status - 8, 11, 3)
//           .fill(isPartial ? ORANGE_LIGHT : GREEN_LIGHT);

//         doc
//           .font("Helvetica-Bold")
//           .fontSize(4.8)
//           .fillColor(isPartial ? ORANGE : GREEN)
//           .text(status, x + 4, y + 6, {
//             width: tableColumns.status - 8,
//             align: "center",
//           });

//         y += rowHeight;
//       });

//       // ---------------------------------------------------
//       // CATEGORY TOTAL
//       // ---------------------------------------------------

//       const totalHeight = 22;

//       if (y + totalHeight > SAFE_BOTTOM) {
//         y = addNewPage();

//         y = drawCategoryHeader(category, items, y, true);

//         y += 4;

//         y = drawTableHeader(y);
//       }

//       doc
//         .roundedRect(MARGIN, y, tableWidth, totalHeight, 3)
//         .fillAndStroke(LIGHT, BORDER);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(5.8)
//         .fillColor(PRIMARY)
//         .text("CATEGORY TOTAL", MARGIN + 7, y + 8);

//       // Only numeric total
//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.5)
//         .fillColor(PRIMARY)
//         .text(
//           formatNumber(categoryTotal),
//           MARGIN + tableColumns.sr + tableColumns.sweet + tableColumns.ordered,
//           y + 8,
//           {
//             width:
//               tableColumns.supplied + tableColumns.unit + tableColumns.status,
//             align: "right",
//           },
//         );

//       return {
//         y: y + totalHeight + 7,
//         total: categoryTotal,
//       };
//     };

//     // =====================================================
//     // FIRST PAGE
//     // =====================================================

//     drawHeader();

//     // Basic information

//     let currentY = drawBasicInfo() + 8;

//     // Party information

//     currentY = drawPartyInfo(currentY) + 7;

//     // Transport

//     currentY = drawTransport(currentY) + 10;

//     // =====================================================
//     // DISPATCHED ITEMS TITLE
//     // =====================================================

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(8)
//       .fillColor(PRIMARY)
//       .text("DISPATCHED ITEMS", MARGIN, currentY);

//     doc
//       .font("Helvetica")
//       .fontSize(5.5)
//       .fillColor(SECONDARY)
//       .text(
//         "Counter-wise and category-wise dispatch details",
//         MARGIN + 95,
//         currentY + 2,
//         {
//           width: CONTENT_WIDTH - 95,
//           align: "right",
//         },
//       );

//     currentY += 17;

//     // =====================================================
//     // COUNTERS
//     // =====================================================

//     let grandTotal = 0;

//     for (const counter of Object.keys(groupedData)) {
//       const categories = groupedData[counter];

//       const counterItems = Object.values(categories).flat();

//       const counterTotal = counterItems.reduce(
//         (sum, item) => sum + Number(item.supplied_quantity || 0),
//         0,
//       );

//       grandTotal += counterTotal;

//       const location = counterItems[0]?.counter_location;

//       // ---------------------------------------------------
//       // Counter header
//       // ---------------------------------------------------

//       if (currentY + 30 > SAFE_BOTTOM) {
//         currentY = addNewPage();
//       }

//       currentY = drawCounterHeader(counter, location, counterTotal, currentY);

//       currentY += 7;

//       // ---------------------------------------------------
//       // Categories
//       // ---------------------------------------------------

//       for (const category of Object.keys(categories)) {
//         const categoryResult = drawCategory(
//           category,
//           categories[category],
//           currentY,
//         );

//         currentY = categoryResult.y;
//       }

//       // ---------------------------------------------------
//       // Counter total
//       // ---------------------------------------------------

//       const counterTotalHeight = 24;

//       if (currentY + counterTotalHeight > SAFE_BOTTOM) {
//         currentY = addNewPage();
//       }

//       doc
//         .roundedRect(MARGIN, currentY, tableWidth, counterTotalHeight, 3)
//         .fill(PRIMARY);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.2)
//         .fillColor(WHITE)
//         .text(`COUNTER TOTAL  •  ${counter}`, MARGIN + 8, currentY + 9, {
//           width: 200,
//           ellipsis: true,
//         });

//       // Only numeric counter total

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(WHITE)
//         .text(
//           formatNumber(counterTotal),
//           MARGIN + tableColumns.sr + tableColumns.sweet + tableColumns.ordered,
//           currentY + 8,
//           {
//             width:
//               tableColumns.supplied + tableColumns.unit + tableColumns.status,
//             align: "right",
//           },
//         );

//       currentY += counterTotalHeight + 12;
//     }

//     // =====================================================
//     // GRAND TOTAL
//     // =====================================================

//     const grandTotalHeight = 52;

//     if (currentY + grandTotalHeight > SAFE_BOTTOM) {
//       currentY = addNewPage();
//     }

//     // Separator

//     doc
//       .moveTo(MARGIN, currentY)
//       .lineTo(MARGIN + tableWidth, currentY)
//       .lineWidth(0.8)
//       .stroke(PRIMARY);

//     currentY += 8;

//     // Grand total box

//     doc
//       .roundedRect(MARGIN, currentY, tableWidth, 40, 5)
//       .fillAndStroke(LIGHT, PRIMARY);

//     doc
//       .font("Helvetica")
//       .fontSize(5.5)
//       .fillColor(SECONDARY)
//       .text("GRAND TOTAL", MARGIN + 10, currentY + 8);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(9)
//       .fillColor(PRIMARY)
//       .text("TOTAL DISPATCHED", MARGIN + 10, currentY + 19);

//     // Only numeric grand total

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(10)
//       .fillColor(PRIMARY)
//       .text(formatNumber(grandTotal), MARGIN + 190, currentY + 13, {
//         width: tableWidth - 200,
//         align: "right",
//       });

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     // =====================================================
//     // RESPONSE
//     // =====================================================

//     const fileUrl = `/uploads/ShopMedia/${fileName}`;

//     const serverUrl = "https://api.joswee.cloud";

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "A5 Chalan PDF generated successfully",
//       filePath: serverUrl + fileUrl,
//     });
//   } catch (error) {
//     console.log("downloadChalanPDF error:", error);

//     return res.status(500).send("Error generating Chalan PDF");
//   }
// }

async function downloadChalanPDF(req, res) {
  try {
    const { chalan_id } = req.data || {};

    if (!chalan_id) {
      return res.status(400).send("Chalan ID required");
    }

    // =====================================================
    // TABLES
    // =====================================================

    const chalanTable = schema + ".chalans";
    const orderTable = schema + ".orders";
    const supplierTable = schema + ".suppliers";
    const shopTable = schema + ".shops";
    const itemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";
    const categoryTable = schema + ".categories";
    const counterTable = schema + ".counters";

    const safeChalanId = String(chalan_id).trim().replaceAll("'", "''");

    // =====================================================
    // COMPANY DETAILS
    // =====================================================

    const COMPANY_NAME = "JODHPUR SWEETS";

    const COMPANY_GSTIN = "08AAWPV0050D1ZK";

    const COMPANY_REGD_OFFICE =
      "Regd.off. : 889/4, 8th C Road, Sardarpura, Jodhpur, 342001.";

    const COMPANY_FACTORY =
      "Factory : 55-a, Industrial Area, New Power House, Jodhpur, 342003.";

    const COMPANY_ADDRESS = "9th 'C' ROAD, SARDARPURA JODHPUR-342003";

    const COMPANY_EMAIL = "info@jodhpursweets.com";

    const COMPANY_PHONE = "0291-2633762";

    // =====================================================
    // LOGO
    // =====================================================

    const LOGO_PATH = "/home/uploads/ShopMedia/1789809020026_logo.jpg";

    // =====================================================
    // FETCH CHALAN DATA
    // =====================================================

    const result = await db_query.customQuery(`
      SELECT

        -- =================================================
        -- CHALAN
        -- =================================================

        ch.id AS chalan_serial_id,
        ch.row_id AS chalan_id,
        ch.dispatch_date,
        ch.transport_details,
        ch.verification_code,
        ch.is_verified,

        -- =================================================
        -- ORDER
        -- =================================================

        o.id AS order_serial_id,
        o.row_id AS order_id,
        o.order_status,

        -- =================================================
        -- SUPPLIER
        -- =================================================

        sup.row_id AS supplier_id,
        sup.supplier_name,
        sup.phone AS supplier_phone,
        sup.address AS supplier_address,

        -- =================================================
        -- SHOP
        -- =================================================

        sh.row_id AS shop_id,
        sh.shop_name,
        sh.city,
        sh.state,
        sh.address AS shop_address,
        sh.phone AS shop_phone,

        -- =================================================
        -- ORDER ITEM
        -- =================================================

        oi.row_id AS order_item_id,
        oi.request_id,
        oi.sweet_id,
        oi.counter_id,
        oi.quantity AS ordered_quantity,
        oi.supplied_quantity,
        oi.item_status,
        oi.order_unit,


        -- =================================================
        -- SWEET
        -- =================================================

        sw.sweet_name,
        COALESCE(oi.order_unit, sw.unit, '-') AS unit,
        sw.hsn_code,

        -- =================================================
        -- CATEGORY
        -- =================================================

        cat.row_id AS category_id,
        cat.category_name,

        -- =================================================
        -- COUNTER
        -- =================================================

        c.counter_name,
        c.location AS counter_location

      FROM ${chalanTable} ch

      INNER JOIN ${orderTable} o
        ON o.row_id = ch.order_id

      LEFT JOIN ${supplierTable} sup
        ON sup.row_id = ch.supplier_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      INNER JOIN ${itemTable} oi
        ON oi.order_id = o.row_id
        AND oi.item_status IN ('ACCEPTED', 'PARTIAL')
        AND oi.supplied_quantity > 0

      LEFT JOIN ${sweetTable} sw
        ON sw.row_id = oi.sweet_id

      LEFT JOIN ${categoryTable} cat
        ON cat.row_id = sw.category_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = oi.counter_id

      WHERE ch.row_id = '${safeChalanId}'

      ORDER BY
        c.counter_name ASC,
        cat.category_name ASC,
        sw.sweet_name ASC
    `);

    const data = result.data || [];

    // =====================================================
    // VALIDATION
    // =====================================================

    if (data.length === 0) {
      return res
        .status(404)
        .send("Chalan not found or no accepted supplied items found");
    }

    const firstRow = data[0];

    // =====================================================
    // DISPLAY IDS
    // =====================================================

    const chalanDisplayId = `CHL-${String(firstRow.chalan_serial_id).padStart(
      6,
      "0",
    )}`;

    const orderDisplayId = `ORD-${String(firstRow.order_serial_id).padStart(
      6,
      "0",
    )}`;

    // =====================================================
    // FILE SETUP
    // =====================================================

    const BASE_UPLOAD_PATH = "/home/uploads";

    const folder = path.join(BASE_UPLOAD_PATH, "ShopMedia");

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, {
        recursive: true,
      });
    }

    const fileName = `Chalan_${Date.now()}.pdf`;

    const filePath = path.join(folder, fileName);

    // =====================================================
    // A5  DOCUMENT
    // =====================================================

    const PAGE_WIDTH = 419.53;
    const PAGE_HEIGHT = 595.28;

    const MARGIN = 28;

    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

    const SAFE_BOTTOM = PAGE_HEIGHT - MARGIN - 25;

    const doc = new PDFDocument({
      size: "A5",

      margins: {
        top: MARGIN,
        bottom: MARGIN,
        left: MARGIN,
        right: MARGIN,
      },

      autoFirstPage: true,

      bufferPages: false,

      info: {
        Title: `Dispatch Challan ${chalanDisplayId}`,

        Author: COMPANY_NAME,

        Subject: "Dispatch Challan",
      },
    });

    const writeStream = fs.createWriteStream(filePath);

    doc.pipe(writeStream);

    // =====================================================
    // HELPERS
    // =====================================================

    const safeText = (value, fallback = "-") => {
      if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
      ) {
        return fallback;
      }

      return String(value);
    };

    const formatDate = (value) => {
      if (!value) {
        return "-";
      }

      try {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
          return "-";
        }

        return date.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
      } catch (error) {
        return "-";
      }
    };

    const formatQuantity = (value) => {
      const number = Number(value || 0);

      if (!Number.isFinite(number)) {
        return "0";
      }

      return number;
    };

    // =====================================================
    // HSN
    // =====================================================

    const getHSN = (item) => {
      return item.hsn_code || item.hsn || item.hsnCode || "-";
    };

    // =====================================================
    // SHOP ADDRESS
    // =====================================================

    const shopAddress = [firstRow.shop_address, firstRow.city, firstRow.state]
      .filter(Boolean)
      .join(", ");

    // =====================================================
    // DRAW LOGO
    // =====================================================

    const drawLogo = (x, y, width, height) => {
      if (!fs.existsSync(LOGO_PATH)) {
        console.log("Logo not found:", LOGO_PATH);

        return;
      }

      try {
        /*
         * IMPORTANT:
         *
         * Reference image has rectangular
         * Jodhpur Sweets logo.
         *
         * So DON'T use circle clipping.
         */

        doc.image(LOGO_PATH, x, y, {
          width,
          height,
        });
      } catch (error) {
        console.log("Logo loading error:", error);
      }
    };

    // =====================================================
    // MAIN HEADER
    // =====================================================

    const drawMainHeader = () => {
      let y = 25;

      // ===================================================
      // TOP BOX
      // ===================================================

      doc.rect(MARGIN, y, CONTENT_WIDTH, 30).lineWidth(0.8).stroke();

      // ---------------------------------------------------
      // GSTIN
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + 8, y + 10, {
          width: 120,
        });

      // ---------------------------------------------------
      // DISPATCH CHALLAN
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .fillColor("#000000")
        .text("DISPATCH CHALLAN", MARGIN + 125, y + 4, {
          width: 230,
          align: "center",
        });

      // ---------------------------------------------------
      // FOR MOVEMENT OF GOODS
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(6.5)
        .fillColor("#000000")
        .text("FOR MOVEMENT OF GOODS", MARGIN + 125, y + 19, {
          width: 230,
          align: "center",
        });

      // ===================================================
      // COMPANY HEADER
      // ===================================================

      y += 43;

      /*
       * Logo position:
       *
       * Left side
       * Similar to physical challan
       */

      const logoX = MARGIN + 8;

      const logoY = y + 2;

      const logoWidth = 62;

      const logoHeight = 68;

      // ---------------------------------------------------
      // LOGO
      // ---------------------------------------------------

      drawLogo(logoX, logoY, logoWidth, logoHeight);

      // ===================================================
      // COMPANY TEXT AREA
      // ===================================================

      /*
       * Keep company content away from logo.
       *
       * Logo occupies approximately
       * x = 36 to 98.
       *
       * Company content starts after it.
       */

      const companyX = MARGIN + 65;

      const companyWidth = CONTENT_WIDTH - 65;

      // ---------------------------------------------------
      // COMPANY NAME
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(20)
        .fillColor("#000000")
        .text(COMPANY_NAME, companyX, y + 2, {
          width: companyWidth,
          align: "center",
        });

      // ---------------------------------------------------
      // REGD OFFICE
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_REGD_OFFICE, companyX, y + 29, {
          width: companyWidth,
          align: "center",
        });

      // ---------------------------------------------------
      // FACTORY
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_FACTORY, companyX, y + 39, {
          width: companyWidth,
          align: "center",
        });

      // ---------------------------------------------------
      // COMPANY ADDRESS
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_ADDRESS, companyX, y + 49, {
          width: companyWidth,
          align: "center",
        });

      // ---------------------------------------------------
      // EMAIL / PHONE
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(
          `Email : ${COMPANY_EMAIL}    CONTACT : ${COMPANY_PHONE}`,
          companyX,
          y + 59,
          {
            width: companyWidth,
            align: "center",
          },
        );

      // ===================================================
      // HEADER BOTTOM LINE
      // ===================================================

      y += 78;

      doc
        .moveTo(MARGIN, y)
        .lineTo(PAGE_WIDTH - MARGIN, y)
        .lineWidth(0.8)
        .stroke();

      return y + 8;
    };

    // =====================================================
    // PARTY INFORMATION
    // =====================================================

    const drawPartyInformation = (startY) => {
      let y = startY;

      const halfWidth = CONTENT_WIDTH / 2;

      // ===================================================
      // CHALLAN NUMBER
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text("Delivery Challan No. :", MARGIN + 4, y);

      doc
        .font("Helvetica")
        .fontSize(8)
        .text(chalanDisplayId, MARGIN + 130, y);

      // ===================================================
      // DATE
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(
          `Date : ${formatDate(firstRow.dispatch_date)}`,
          MARGIN + halfWidth + 35,
          y,
          {
            width: halfWidth - 40,
            align: "right",
          },
        );

      // ===================================================
      // VERIFICATION CODE
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Verification Code :", MARGIN + 4, y + 12);

      doc
        .font("Helvetica")
        .fontSize(8)
        .text(safeText(firstRow.verification_code), MARGIN + 100, y + 12, {
          width: halfWidth - 105,
          ellipsis: true,
        });

      // ===================================================
      // FROM / TO
      // ===================================================

      y += 25;

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("From :", MARGIN + 4, y);

      doc
        .font("Helvetica")
        .fontSize(8)
        .text(COMPANY_NAME, MARGIN + 45, y);

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("To :", MARGIN + halfWidth + 4, y);

      doc
        .font("Helvetica")
        .fontSize(8)
        .text(safeText(firstRow.shop_name), MARGIN + halfWidth + 38, y, {
          width: halfWidth - 45,
          ellipsis: true,
        });

      // ===================================================
      // GSTIN / ADDRESS
      // ===================================================

      y += 23;

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + 4, y);

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Address :", MARGIN + halfWidth + 4, y);

      doc
        .font("Helvetica")
        .fontSize(8)
        .text(safeText(shopAddress), MARGIN + halfWidth + 58, y, {
          width: halfWidth - 63,
          ellipsis: true,
        });

      // ===================================================
      // SHOP GSTIN
      // ===================================================

      y += 23;

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + halfWidth + 4, y);

      // ===================================================
      // DIVIDER
      // ===================================================

      y += 12;

      doc
        .moveTo(MARGIN, y)
        .lineTo(PAGE_WIDTH - MARGIN, y)
        .lineWidth(0.7)
        .stroke();

      return y + 9;
    };

    // =====================================================
    // TABLE CONFIG
    // =====================================================

    const SERIAL_WIDTH = 38;

    const PRODUCT_WIDTH = 175;

    const HSN_WIDTH = 85;

    const QTY_WIDTH = CONTENT_WIDTH - SERIAL_WIDTH - PRODUCT_WIDTH - HSN_WIDTH;

    const TABLE_WIDTH = SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH + QTY_WIDTH;

    const TABLE_HEADER_HEIGHT = 25;

    // =====================================================
    // TABLE HEADER
    // =====================================================

    const drawTableHeader = (y) => {
      // ---------------------------------------------------
      // OUTER BORDER
      // ---------------------------------------------------

      doc
        .rect(MARGIN, y, TABLE_WIDTH, TABLE_HEADER_HEIGHT)
        .lineWidth(0.8)
        .stroke();

      // ---------------------------------------------------
      // VERTICAL 1
      // ---------------------------------------------------

      let x = MARGIN + SERIAL_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + TABLE_HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ---------------------------------------------------
      // VERTICAL 2
      // ---------------------------------------------------

      x += PRODUCT_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + TABLE_HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ---------------------------------------------------
      // VERTICAL 3
      // ---------------------------------------------------

      x += HSN_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + TABLE_HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ---------------------------------------------------
      // TEXT
      // ---------------------------------------------------

      doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");

      // S.No.

      doc.text("S.No.", MARGIN, y + 8, {
        width: SERIAL_WIDTH,
        align: "center",
      });

      // Product

      doc.text("Product", MARGIN + SERIAL_WIDTH, y + 8, {
        width: PRODUCT_WIDTH,
        align: "center",
      });

      // HSN

      doc.text("HSN", MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH, y + 8, {
        width: HSN_WIDTH,
        align: "center",
      });

      // Qty

      doc.text(
        "Qty.",
        MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH,
        y + 8,
        {
          width: QTY_WIDTH,
          align: "center",
        },
      );

      return y + TABLE_HEADER_HEIGHT;
    };

    // =====================================================
    // TABLE ITEM ROW
    // =====================================================

    const drawItemRow = (item, index, y, rowHeight) => {
      // ---------------------------------------------------
      // OUTER BORDER
      // ---------------------------------------------------

      doc.rect(MARGIN, y, TABLE_WIDTH, rowHeight).lineWidth(0.5).stroke();

      // ---------------------------------------------------
      // VERTICAL LINES
      // ---------------------------------------------------

      let x = MARGIN + SERIAL_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      x += PRODUCT_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      x += HSN_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      // ---------------------------------------------------
      // SERIAL
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(String(index + 1), MARGIN, y + 9, {
          width: SERIAL_WIDTH,
          align: "center",
        });

      // ---------------------------------------------------
      // PRODUCT
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(safeText(item.sweet_name), MARGIN + SERIAL_WIDTH + 8, y + 9, {
          width: PRODUCT_WIDTH - 16,
          ellipsis: true,
          lineBreak: false,
        });

      // ---------------------------------------------------
      // HSN
      // ---------------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(getHSN(item), MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH, y + 9, {
          width: HSN_WIDTH,
          align: "center",
          ellipsis: true,
          lineBreak: false,
        });

      // ---------------------------------------------------
      // QTY
      // ---------------------------------------------------

      const qtyX = MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH;

      // const quantity = formatQuantity(item.supplied_quantity);

      // doc
      //   .font("Helvetica")
      //   .fontSize(8)
      //   .fillColor("#000000")
      //   .text(quantity, qtyX + 6, y + 9, {
      //     width: QTY_WIDTH - 12,
      //     align: "center",
      //     lineBreak: false,
      //   });

      const quantity = formatQuantity(item.supplied_quantity);

      const quantityText =
        item.unit && item.unit !== "-" ? `${quantity} ${item.unit}` : quantity;

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(quantityText, qtyX + 6, y + 9, {
          width: QTY_WIDTH - 12,
          align: "center",
          lineBreak: false,
        });

      return y + rowHeight;
    };

    // =====================================================
    // NET TOTAL
    // =====================================================

    const drawNetTotal = (y, totalQuantity) => {
      const totalHeight = 30;

      // ---------------------------------------------------
      // BORDER
      // ---------------------------------------------------

      doc.rect(MARGIN, y, TABLE_WIDTH, totalHeight).lineWidth(0.8).stroke();

      // ---------------------------------------------------
      // QTY DIVIDER
      // ---------------------------------------------------

      const qtyX = MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH;

      doc
        .moveTo(qtyX, y)
        .lineTo(qtyX, y + totalHeight)
        .lineWidth(0.5)
        .stroke();

      // ---------------------------------------------------
      // LABEL
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text("Net Total", MARGIN, y + 10, {
          width: SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH - 10,
          align: "right",
        });

      // ---------------------------------------------------
      // TOTAL QTY
      // ---------------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#000000")
        .text(formatQuantity(totalQuantity), qtyX + 6, y + 9, {
          width: QTY_WIDTH - 12,
          align: "center",
          lineBreak: false,
        });

      return y + totalHeight;
    };

    // =====================================================
    // RECEIVER / SIGNATURE
    // =====================================================

    const drawReceiverSection = (y) => {
      const boxHeight = 82;

      // ---------------------------------------------------
      // OUTER BOX
      // ---------------------------------------------------

      doc.rect(MARGIN, y, CONTENT_WIDTH, boxHeight).lineWidth(0.8).stroke();

      // ---------------------------------------------------
      // CENTER LINE
      // ---------------------------------------------------

      const centerX = MARGIN + CONTENT_WIDTH / 2;

      doc
        .moveTo(centerX, y)
        .lineTo(centerX, y + boxHeight)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // LEFT
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text("Receiver Name", MARGIN + 8, y + 14);

      doc
        .moveTo(MARGIN + 95, y + 21)
        .lineTo(centerX - 15, y + 21)
        .lineWidth(0.5)
        .stroke();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Date", MARGIN + 8, y + 48);

      doc
        .moveTo(MARGIN + 95, y + 55)
        .lineTo(centerX - 15, y + 55)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // RIGHT
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`For : ${COMPANY_NAME}`, centerX + 10, y + 14);

      doc
        .moveTo(centerX + 65, y + 55)
        .lineTo(PAGE_WIDTH - MARGIN - 15, y + 55)
        .lineWidth(0.5)
        .stroke();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Authorised Signatory", centerX + 10, y + 63, {
          width: CONTENT_WIDTH / 2 - 20,
          align: "center",
        });

      return y + boxHeight;
    };

    // =====================================================
    // FIRST PAGE
    // =====================================================

    let currentY = drawMainHeader();

    currentY = drawPartyInformation(currentY);

    // =====================================================
    // TABLE
    // =====================================================

    let tableY = currentY;

    tableY = drawTableHeader(tableY);

    // =====================================================
    // ITEMS
    // =====================================================

    let grandTotal = 0;

    const ROW_HEIGHT = 30;

    data.forEach((item, index) => {
      const suppliedQuantity = Number(item.supplied_quantity || 0);

      grandTotal += suppliedQuantity;

      // -------------------------------------------------
      // PAGE BREAK
      // -------------------------------------------------

      if (tableY + ROW_HEIGHT + 120 > SAFE_BOTTOM) {
        doc.addPage({
          size: "A5",

          margins: {
            top: MARGIN,
            bottom: MARGIN,
            left: MARGIN,
            right: MARGIN,
          },
        });

        // ------------------------------------------------
        // CONTINUATION HEADER
        // ------------------------------------------------

        doc
          .font("Helvetica-Bold")
          .fontSize(16)
          .fillColor("#000000")
          .text(COMPANY_NAME, MARGIN, 25, {
            width: CONTENT_WIDTH,
            align: "center",
          });

        doc
          .font("Helvetica-Bold")
          .fontSize(10)
          .text("DISPATCH CHALLAN - CONTINUED", MARGIN, 49, {
            width: CONTENT_WIDTH,
            align: "center",
          });

        doc
          .moveTo(MARGIN, 68)
          .lineTo(PAGE_WIDTH - MARGIN, 68)
          .lineWidth(0.7)
          .stroke();

        tableY = 82;

        tableY = drawTableHeader(tableY);
      }

      tableY = drawItemRow(item, index, tableY, ROW_HEIGHT);
    });

    // =====================================================
    // TOTAL PAGE CHECK
    // =====================================================

    if (tableY + 30 + 105 > SAFE_BOTTOM) {
      doc.addPage({
        size: "A4",

        margins: {
          top: MARGIN,
          bottom: MARGIN,
          left: MARGIN,
          right: MARGIN,
        },
      });

      doc
        .font("Helvetica-Bold")
        .fontSize(16)
        .fillColor("#000000")
        .text(COMPANY_NAME, MARGIN, 25, {
          width: CONTENT_WIDTH,
          align: "center",
        });

      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .text("DISPATCH CHALLAN - SUMMARY", MARGIN, 49, {
          width: CONTENT_WIDTH,
          align: "center",
        });

      doc
        .moveTo(MARGIN, 68)
        .lineTo(PAGE_WIDTH - MARGIN, 68)
        .lineWidth(0.7)
        .stroke();

      tableY = 82;
    }

    // =====================================================
    // NET TOTAL
    // =====================================================

    tableY = drawNetTotal(tableY, grandTotal);

    // =====================================================
    // RECEIVER SECTION
    // =====================================================

    drawReceiverSection(tableY + 15);

    // =====================================================
    // END PDF
    // =====================================================

    doc.end();

    // =====================================================
    // RESPONSE
    // =====================================================

    writeStream.on("finish", () => {
      const fileUrl = `/uploads/ShopMedia/${fileName}`;

      const serverUrl = "https://api.joswee.cloud";

      return libFunc.sendResponse(res, {
        status: 0,

        msg: "Dispatch Challan PDF generated successfully",

        filePath: serverUrl + fileUrl,
      });
    });

    writeStream.on("error", (error) => {
      console.log("Chalan PDF write error:", error);

      if (!res.headersSent) {
        return res.status(500).send("Error writing Chalan PDF");
      }
    });
  } catch (error) {
    console.log("downloadChalanPDF error:", error);

    if (!res.headersSent) {
      return res.status(500).send("Error generating Chalan PDF");
    }
  }
}

// async function downloadOrderRequestPDF(req, res) {
//   try {
//     const { order_id } = req.data || {};

//     if (!order_id) {
//       return res.status(400).send("Order ID required");
//     }

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const shopTable = schema + ".shops";
//     const sweetTable = schema + ".sweets";
//     const counterTable = schema + ".counters";
//     const categoryTable = schema + ".categories";
//     const departmentTable = schema + ".departments";

//     const safeOrderId = order_id.trim().replaceAll("'", "\\'");

//     // =====================================================
//     // FETCH ORDER DATA
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         -- Order
//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,
//         o.order_date,
//         o.supplier_id,

//         -- Shop
//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.address AS shop_address,
//         sh.city,
//         sh.state,
//         sh.phone AS shop_phone,

//         -- Order Item
//         oi.row_id AS order_item_id,
//         oi.request_id,
//         oi.quantity,
//         oi.item_status,
//         oi.counter_id,

//         -- Sweet
//         sw.row_id AS sweet_id,
//         COALESCE(sw.sweet_name, 'Unknown Sweet') AS sweet_name,
//         COALESCE(sw.unit, '-') AS unit,

//         -- Counter
//         c.row_id AS counter_id,
//         COALESCE(c.counter_name, 'Default Counter') AS counter_name,
//         c.location AS counter_location,

//         -- Category
//         cat.row_id AS category_id,
//         COALESCE(cat.category_name, 'Others') AS category_name,

//         -- Department
//         d.row_id AS department_id,
//         COALESCE(d.department_name, 'Others') AS department_name

//       FROM ${orderTable} o

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${departmentTable} d
//         ON d.row_id = cat.department_id

//       WHERE o.row_id = '${safeOrderId}'

//       ORDER BY
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     const data = result.data || [];

//     if (data.length === 0) {
//       return res.status(404).send("No order found");
//     }

//     const order = data[0];

//     // =====================================================
//     // ORDER DISPLAY ID
//     // =====================================================

//     const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(
//       6,
//       "0",
//     )}`;

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "/home/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "OrderRequests");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `OrderRequest_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     // =====================================================
//     // LOGO
//     // =====================================================

//     const LOGO_PATH = "/home/uploads/ShopMedia/1789809020026_logo.jpg";

//     // =====================================================
//     // A5 DOCUMENT
//     // =====================================================

//     const PAGE_WIDTH = 419.53;
//     const PAGE_HEIGHT = 595.28;

//     const MARGIN = 22;

//     const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

//     const doc = new PDFDocument({
//       size: "A5",
//       margin: MARGIN,
//       autoFirstPage: true,
//       bufferPages: false,

//       info: {
//         Title: `Order Request ${orderDisplayId}`,
//         Author: "Jodhpur Sweets",
//         Subject: "Purchase / Stock Order Request",
//       },
//     });

//     doc.pipe(fs.createWriteStream(filePath));

//     // =====================================================
//     // COLORS
//     // =====================================================

//     const PRIMARY = "#111827";
//     const DARK = "#1F2937";
//     const SECONDARY = "#6B7280";
//     const BORDER = "#D1D5DB";
//     const LIGHT_BORDER = "#E5E7EB";
//     const LIGHT_BG = "#F8FAFC";
//     const TOTAL_BG = "#F1F5F9";
//     const WHITE = "#FFFFFF";

//     // =====================================================
//     // HELPERS
//     // =====================================================

//     const safeText = (value, fallback = "-") => {
//       if (
//         value === null ||
//         value === undefined ||
//         String(value).trim() === ""
//       ) {
//         return fallback;
//       }

//       return String(value);
//     };

//     const formatDate = (value) => {
//       if (!value) return "-";

//       try {
//         return new Date(value).toLocaleDateString("en-IN", {
//           day: "2-digit",
//           month: "2-digit",
//           year: "numeric",
//         });
//       } catch (error) {
//         return "-";
//       }
//     };

//     const shopAddress = [order.shop_address, order.city, order.state]
//       .filter(Boolean)
//       .join(", ");

//     // =====================================================
//     // STATUS STYLE
//     // =====================================================

//     const getStatusStyle = (status) => {
//       const normalized = String(status || "PENDING").toUpperCase();

//       if (normalized === "ACCEPTED") {
//         return {
//           bg: "#DCFCE7",
//           text: "#166534",
//         };
//       }

//       if (normalized === "DISPATCHED") {
//         return {
//           bg: "#DBEAFE",
//           text: "#1D4ED8",
//         };
//       }

//       if (normalized === "DELIVERED") {
//         return {
//           bg: "#D1FAE5",
//           text: "#047857",
//         };
//       }

//       if (normalized === "REJECTED") {
//         return {
//           bg: "#FEE2E2",
//           text: "#B91C1C",
//         };
//       }

//       return {
//         bg: "#FEF3C7",
//         text: "#92400E",
//       };
//     };

//     const status = String(order.order_status || "PENDING").toUpperCase();

//     const statusStyle = getStatusStyle(status);

//     // =====================================================
//     // PAGE HEADER
//     // =====================================================

//     const drawPageHeader = (isFirstPage = false) => {
//       const top = 18;

//       const logoSize = isFirstPage ? 48 : 30;

//       // ---------------------------------------------------
//       // LOGO
//       // ---------------------------------------------------

//       if (fs.existsSync(LOGO_PATH)) {
//         try {
//           doc.save();

//           doc
//             .circle(MARGIN + logoSize / 2, top + logoSize / 2, logoSize / 2)
//             .clip();

//           doc.image(LOGO_PATH, MARGIN, top, {
//             width: logoSize,
//             height: logoSize,
//           });

//           doc.restore();

//           doc
//             .circle(MARGIN + logoSize / 2, top + logoSize / 2, logoSize / 2)
//             .lineWidth(0.8)
//             .stroke(BORDER);
//         } catch (logoError) {
//           console.log("Logo loading error:", logoError);
//         }
//       }

//       // ---------------------------------------------------
//       // COMPANY NAME
//       // ---------------------------------------------------

//       const companyX = MARGIN + logoSize + 10;

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(isFirstPage ? 12 : 9)
//         .fillColor(PRIMARY)
//         .text("JODHPUR SWEETS", companyX, top + 5, {
//           width: 170,
//         });

//       doc
//         .font("Helvetica")
//         .fontSize(isFirstPage ? 6.5 : 5.5)
//         .fillColor(SECONDARY)
//         .text("Purchase & Inventory Management", companyX, top + 21, {
//           width: 170,
//         });

//       // ---------------------------------------------------
//       // DOCUMENT TITLE
//       // ---------------------------------------------------

//       if (isFirstPage) {
//         doc
//           .font("Helvetica-Bold")
//           .fontSize(11)
//           .fillColor(PRIMARY)
//           .text("ORDER REQUEST", PAGE_WIDTH - MARGIN - 125, top + 3, {
//             width: 125,
//             align: "right",
//           });

//         doc
//           .font("Helvetica")
//           .fontSize(6)
//           .fillColor(SECONDARY)
//           .text(
//             "PURCHASE / STOCK DOCUMENT",
//             PAGE_WIDTH - MARGIN - 125,
//             top + 20,
//             {
//               width: 125,
//               align: "right",
//             },
//           );
//       } else {
//         doc
//           .font("Helvetica-Bold")
//           .fontSize(7)
//           .fillColor(PRIMARY)
//           .text("ORDER REQUEST", PAGE_WIDTH - MARGIN - 100, top + 8, {
//             width: 100,
//             align: "right",
//           });
//       }

//       // ---------------------------------------------------
//       // HEADER LINE
//       // ---------------------------------------------------

//       const dividerY = isFirstPage ? 76 : 54;

//       doc
//         .moveTo(MARGIN, dividerY)
//         .lineTo(PAGE_WIDTH - MARGIN, dividerY)
//         .lineWidth(1)
//         .stroke(PRIMARY);

//       return dividerY;
//     };

//     // =====================================================
//     // TABLE CONFIG
//     // =====================================================

//     const rowHeight = 21;

//     const colWidths = {
//       sr: 24,
//       sweet: 105,
//       department: 56,
//       category: 58,
//       counter: 60,
//       qty: 38,
//       unit: 34,
//     };

//     const totalWidth =
//       colWidths.sr +
//       colWidths.sweet +
//       colWidths.department +
//       colWidths.category +
//       colWidths.counter +
//       colWidths.qty +
//       colWidths.unit;

//     // =====================================================
//     // TABLE HEADER
//     // =====================================================

//     const drawTableHeader = (y) => {
//       doc.roundedRect(MARGIN, y, totalWidth, rowHeight, 3).fill(PRIMARY);

//       doc.font("Helvetica-Bold").fontSize(5.8).fillColor(WHITE);

//       let x = MARGIN;

//       doc.text("#", x, y + 7, {
//         width: colWidths.sr,
//         align: "center",
//       });

//       x += colWidths.sr;

//       doc.text("ITEM / SWEET", x + 3, y + 7, {
//         width: colWidths.sweet - 6,
//       });

//       x += colWidths.sweet;

//       doc.text("DEPT.", x, y + 7, {
//         width: colWidths.department,
//         align: "center",
//       });

//       x += colWidths.department;

//       doc.text("CATEGORY", x, y + 7, {
//         width: colWidths.category,
//         align: "center",
//       });

//       x += colWidths.category;

//       doc.text("COUNTER", x, y + 7, {
//         width: colWidths.counter,
//         align: "center",
//       });

//       x += colWidths.counter;

//       doc.text("QTY", x, y + 7, {
//         width: colWidths.qty,
//         align: "center",
//       });

//       x += colWidths.qty;

//       doc.text("UNIT", x, y + 7, {
//         width: colWidths.unit,
//         align: "center",
//       });

//       return y + rowHeight;
//     };

//     // =====================================================
//     // ITEM ROW
//     // =====================================================

//     const drawItemRow = (item, index, yPosition) => {
//       const qty = Number(item.quantity || 0);

//       const rowBg = index % 2 === 0 ? "#FFFFFF" : "#F8FAFC";

//       doc.rect(MARGIN, yPosition, totalWidth, rowHeight).fill(rowBg);

//       doc
//         .moveTo(MARGIN, yPosition + rowHeight)
//         .lineTo(MARGIN + totalWidth, yPosition + rowHeight)
//         .lineWidth(0.3)
//         .stroke(LIGHT_BORDER);

//       let x = MARGIN;

//       // SR

//       doc
//         .font("Helvetica")
//         .fontSize(6)
//         .fillColor(SECONDARY)
//         .text(String(index + 1), x, yPosition + 7, {
//           width: colWidths.sr,
//           align: "center",
//         });

//       x += colWidths.sr;

//       // SWEET

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.2)
//         .fillColor(PRIMARY)
//         .text(safeText(item.sweet_name), x + 4, yPosition + 7, {
//           width: colWidths.sweet - 8,
//           ellipsis: true,
//           lineBreak: false,
//         });

//       x += colWidths.sweet;

//       // DEPARTMENT

//       doc
//         .font("Helvetica")
//         .fontSize(5.7)
//         .fillColor(DARK)
//         .text(safeText(item.department_name), x + 2, yPosition + 7, {
//           width: colWidths.department - 4,
//           align: "center",
//           ellipsis: true,
//           lineBreak: false,
//         });

//       x += colWidths.department;

//       // CATEGORY

//       doc
//         .font("Helvetica")
//         .fontSize(5.7)
//         .fillColor(DARK)
//         .text(safeText(item.category_name), x + 2, yPosition + 7, {
//           width: colWidths.category - 4,
//           align: "center",
//           ellipsis: true,
//           lineBreak: false,
//         });

//       x += colWidths.category;

//       // COUNTER

//       doc
//         .font("Helvetica")
//         .fontSize(5.7)
//         .fillColor(DARK)
//         .text(safeText(item.counter_name), x + 2, yPosition + 7, {
//           width: colWidths.counter - 4,
//           align: "center",
//           ellipsis: true,
//           lineBreak: false,
//         });

//       x += colWidths.counter;

//       // QTY

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(6.5)
//         .fillColor(PRIMARY)
//         .text(String(qty), x, yPosition + 6.5, {
//           width: colWidths.qty,
//           align: "center",
//         });

//       x += colWidths.qty;

//       // UNIT

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(DARK)
//         .text(safeText(item.unit), x, yPosition + 7, {
//           width: colWidths.unit,
//           align: "center",
//           ellipsis: true,
//         });

//       return yPosition + rowHeight;
//     };

//     // =====================================================
//     // FIRST PAGE
//     // =====================================================

//     const headerBottom = drawPageHeader(true);

//     // =====================================================
//     // ORDER META
//     // =====================================================

//     const metaTop = headerBottom + 12;

//     const metaHeight = 58;

//     doc
//       .roundedRect(MARGIN, metaTop, CONTENT_WIDTH, metaHeight, 4)
//       .fillAndStroke(LIGHT_BG, BORDER);

//     doc
//       .moveTo(MARGIN + CONTENT_WIDTH / 2, metaTop + 8)
//       .lineTo(MARGIN + CONTENT_WIDTH / 2, metaTop + metaHeight - 8)
//       .lineWidth(0.5)
//       .stroke(LIGHT_BORDER);

//     // LEFT

//     const leftX = MARGIN + 10;

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("ORDER NUMBER", leftX, metaTop + 9);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(9)
//       .fillColor(PRIMARY)
//       .text(orderDisplayId, leftX, metaTop + 20);

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("ORDER DATE", leftX, metaTop + 38);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(7)
//       .fillColor(DARK)
//       .text(formatDate(order.order_date), leftX + 58, metaTop + 37);

//     // RIGHT

//     const rightX = MARGIN + CONTENT_WIDTH / 2 + 10;

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("DOCUMENT STATUS", rightX, metaTop + 9);

//     doc.roundedRect(rightX, metaTop + 19, 82, 18, 4).fill(statusStyle.bg);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(6.5)
//       .fillColor(statusStyle.text)
//       .text(status, rightX, metaTop + 25, {
//         width: 82,
//         align: "center",
//       });

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("REQUEST TYPE", rightX, metaTop + 43);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(6.5)
//       .fillColor(DARK)
//       .text("STOCK / PURCHASE", rightX + 55, metaTop + 42);

//     // =====================================================
//     // ORDER DETAILS
//     // =====================================================

//     const detailsTop = metaTop + metaHeight + 14;

//     const detailsHeight = 82;

//     doc
//       .roundedRect(MARGIN, detailsTop, CONTENT_WIDTH, detailsHeight, 4)
//       .fillAndStroke(WHITE, BORDER);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(7)
//       .fillColor(PRIMARY)
//       .text("ORDER DETAILS", MARGIN + 10, detailsTop + 9);

//     doc
//       .moveTo(MARGIN + 10, detailsTop + 22)
//       .lineTo(PAGE_WIDTH - MARGIN - 10, detailsTop + 22)
//       .lineWidth(0.5)
//       .stroke(LIGHT_BORDER);

//     // SHOP

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("SHOP", MARGIN + 10, detailsTop + 31);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(7)
//       .fillColor(DARK)
//       .text(safeText(order.shop_name), MARGIN + 10, detailsTop + 42, {
//         width: 160,
//         ellipsis: true,
//       });

//     // PHONE

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("PHONE", MARGIN + 205, detailsTop + 31);

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(7)
//       .fillColor(DARK)
//       .text(safeText(order.shop_phone), MARGIN + 205, detailsTop + 42, {
//         width: 145,
//         ellipsis: true,
//       });

//     // ADDRESS

//     doc
//       .font("Helvetica")
//       .fontSize(5.8)
//       .fillColor(SECONDARY)
//       .text("ADDRESS", MARGIN + 10, detailsTop + 60);

//     doc
//       .font("Helvetica")
//       .fontSize(6.5)
//       .fillColor(DARK)
//       .text(safeText(shopAddress), MARGIN + 55, detailsTop + 59, {
//         width: CONTENT_WIDTH - 65,
//         ellipsis: true,
//       });

//     // =====================================================
//     // ITEMS TITLE
//     // =====================================================

//     const tableTitleY = detailsTop + detailsHeight + 15;

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(8)
//       .fillColor(PRIMARY)
//       .text("ITEM DETAILS", MARGIN, tableTitleY);

//     doc
//       .font("Helvetica")
//       .fontSize(5.5)
//       .fillColor(SECONDARY)
//       .text(
//         `${data.length} item${data.length === 1 ? "" : "s"}`,
//         PAGE_WIDTH - MARGIN - 80,
//         tableTitleY + 2,
//         {
//           width: 80,
//           align: "right",
//         },
//       );

//     // =====================================================
//     // TABLE START
//     // =====================================================

//     let tableTop = tableTitleY + 15;

//     let y = drawTableHeader(tableTop);

//     let grandTotal = 0;

//     // =====================================================
//     // ITEMS
//     // =====================================================

//     data.forEach((item, index) => {
//       const qty = Number(item.quantity || 0);

//       grandTotal += qty;

//       // IMPORTANT:
//       // Keep enough space for total.
//       // Footer has been completely removed.

//       const bottomSafeArea = 42;

//       if (y + rowHeight > PAGE_HEIGHT - bottomSafeArea) {
//         // Close current table
//         if (y > tableTop) {
//           doc
//             .rect(MARGIN, tableTop, totalWidth, y - tableTop)
//             .lineWidth(0.5)
//             .stroke(BORDER);
//         }

//         // New page
//         doc.addPage({
//           size: "A5",
//           margin: MARGIN,
//         });

//         drawPageHeader(false);

//         const continuationY = 70;

//         doc
//           .font("Helvetica-Bold")
//           .fontSize(7)
//           .fillColor(PRIMARY)
//           .text("ITEM DETAILS — CONTINUED", MARGIN, continuationY);

//         tableTop = continuationY + 14;

//         y = drawTableHeader(tableTop);
//       }

//       y = drawItemRow(item, index, y);
//     });

//     // =====================================================
//     // TOTAL ROW
//     // =====================================================

//     const totalRowHeight = 25;

//     // Keep total on current page whenever possible.
//     // If it doesn't fit, create exactly ONE new page.

//     if (y + totalRowHeight > PAGE_HEIGHT - 42) {
//       if (y > tableTop) {
//         doc
//           .rect(MARGIN, tableTop, totalWidth, y - tableTop)
//           .lineWidth(0.5)
//           .stroke(BORDER);
//       }

//       doc.addPage({
//         size: "A5",
//         margin: MARGIN,
//       });

//       drawPageHeader(false);

//       const summaryY = 70;

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(PRIMARY)
//         .text("ORDER SUMMARY", MARGIN, summaryY);

//       tableTop = summaryY + 14;

//       y = drawTableHeader(tableTop);
//     }

//     // =====================================================
//     // TOTAL ROW
//     // =====================================================

//     doc.rect(MARGIN, y, totalWidth, totalRowHeight).fill(TOTAL_BG);

//     doc
//       .rect(MARGIN, y, totalWidth, totalRowHeight)
//       .lineWidth(0.5)
//       .stroke(BORDER);

//     const totalLabelWidth =
//       colWidths.sr +
//       colWidths.sweet +
//       colWidths.department +
//       colWidths.category +
//       colWidths.counter;

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(7)
//       .fillColor(PRIMARY)
//       .text("TOTAL QUANTITY", MARGIN + 8, y + 8, {
//         width: totalLabelWidth - 10,
//       });

//     const totalQtyX =
//       MARGIN +
//       colWidths.sr +
//       colWidths.sweet +
//       colWidths.department +
//       colWidths.category +
//       colWidths.counter;

//     doc
//       .font("Helvetica-Bold")
//       .fontSize(9)
//       .fillColor(PRIMARY)
//       .text(String(grandTotal), totalQtyX, y + 7, {
//         width: colWidths.qty,
//         align: "center",
//       });

//     doc
//       .font("Helvetica")
//       .fontSize(6)
//       .fillColor(SECONDARY)
//       .text("TOTAL", totalQtyX + colWidths.qty, y + 8, {
//         width: colWidths.unit,
//         align: "center",
//       });

//     // =====================================================
//     // FINAL TABLE BORDER
//     // =====================================================

//     const tableBottom = y + totalRowHeight;

//     doc
//       .rect(MARGIN, tableTop, totalWidth, tableBottom - tableTop)
//       .lineWidth(0.5)
//       .stroke(BORDER);

//     // =====================================================
//     // SUMMARY BOX
//     // =====================================================

//     const summaryTop = tableBottom + 12;

//     const summaryHeight = 42;

//     // VERY IMPORTANT:
//     // Only draw summary if it safely fits.
//     // Otherwise SKIP it instead of allowing PDFKit
//     // to automatically create a blank page.

//     if (summaryTop + summaryHeight <= PAGE_HEIGHT - 30) {
//       doc
//         .roundedRect(MARGIN, summaryTop, CONTENT_WIDTH, summaryHeight, 4)
//         .fillAndStroke(WHITE, BORDER);

//       // TOTAL ITEMS

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text("TOTAL ITEMS", MARGIN + 10, summaryTop + 8);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(8)
//         .fillColor(PRIMARY)
//         .text(String(data.length), MARGIN + 10, summaryTop + 19);

//       // TOTAL QUANTITY

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text("TOTAL QUANTITY", MARGIN + 125, summaryTop + 8);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(8)
//         .fillColor(PRIMARY)
//         .text(String(grandTotal), MARGIN + 125, summaryTop + 19);

//       // STATUS

//       doc
//         .font("Helvetica")
//         .fontSize(5.8)
//         .fillColor(SECONDARY)
//         .text("DOCUMENT STATUS", MARGIN + 245, summaryTop + 8);

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor(statusStyle.text)
//         .text(status, MARGIN + 245, summaryTop + 19);
//     }

//     // =====================================================
//     // NO FOOTER
//     // =====================================================
//     //
//     // IMPORTANT:
//     // Do NOT add footer here.
//     //
//     // This was causing PDFKit to automatically
//     // create additional blank pages because the
//     // footer was positioned outside the usable A5
//     // content area.
//     //
//     // =====================================================

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     // =====================================================
//     // RESPONSE
//     // =====================================================

//     const fileUrl = `/uploads/OrderRequests/${fileName}`;

//     const serverUrl = "https://api.joswee.cloud";

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Professional A5 order request PDF generated successfully",
//       filePath: serverUrl + fileUrl,
//     });
//   } catch (error) {
//     console.log("downloadOrderRequestPDF error:", error);

//     return res.status(500).send("Error generating order request PDF");
//   }
// }

async function downloadOrderRequestPDF(req, res) {
  try {
    const { order_id } = req.data || {};

    if (!order_id) {
      return res.status(400).send("Order ID required");
    }

    // =====================================================
    // TABLES
    // =====================================================

    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const shopTable = schema + ".shops";
    const sweetTable = schema + ".sweets";
    const counterTable = schema + ".counters";
    const categoryTable = schema + ".categories";
    const departmentTable = schema + ".departments";

    const safeOrderId = String(order_id).trim().replaceAll("'", "''");

    // =====================================================
    // COMPANY DETAILS
    // =====================================================

    const COMPANY_NAME = "JODHPUR SWEETS";

    const COMPANY_GSTIN = "08AAWPV0050D1ZK";

    const COMPANY_REGD_OFFICE =
      "Regd.off. : 889/4, 8th C Road, Sardarpura, Jodhpur, 342001.";

    const COMPANY_FACTORY =
      "Factory : 55-a, Industrial Area, New Power House, Jodhpur, 342003.";

    const COMPANY_ADDRESS = "9th C' ROAD, SARDARPURA JODHPUR-342003";

    const COMPANY_EMAIL = "info@jodhpursweets.com";

    const COMPANY_PHONE = "0291-2633762";

    // =====================================================
    // LOGO
    // =====================================================

    const LOGO_PATH = "/home/uploads/ShopMedia/1789809020026_logo.jpg";

    // =====================================================
    // FETCH ORDER DATA
    // =====================================================

    const result = await db_query.customQuery(`
      SELECT

        -- ===============================================
        -- ORDER
        -- ===============================================

        o.id AS order_serial_id,
        o.row_id AS order_id,
        o.order_status,
        o.order_date,
        o.supplier_id,

        -- ===============================================
        -- SHOP
        -- ===============================================

        sh.row_id AS shop_id,
        sh.shop_name,
        sh.address AS shop_address,
        sh.city,
        sh.state,
        sh.phone AS shop_phone,

        -- ===============================================
        -- ORDER ITEM
        -- ===============================================

        oi.row_id AS order_item_id,
        oi.request_id,
        oi.quantity,
        oi.item_status,
        oi.counter_id,
        oi.order_unit,

        -- ===============================================
        -- SWEET
        -- ===============================================

        sw.row_id AS sweet_id,
        sw.hsn_code,

        COALESCE(
          sw.sweet_name,
          'Unknown Sweet'
        ) AS sweet_name,

        COALESCE(
        oi.order_unit,
          sw.unit,
          '-'
        ) AS unit,

        -- ===============================================
        -- COUNTER
        -- ===============================================

        c.row_id AS counter_id,

        COALESCE(
          c.counter_name,
          'Default Counter'
        ) AS counter_name,

        c.location AS counter_location,

        -- ===============================================
        -- CATEGORY
        -- ===============================================

        cat.row_id AS category_id,

        COALESCE(
          cat.category_name,
          'Others'
        ) AS category_name,

        -- ===============================================
        -- DEPARTMENT
        -- ===============================================

        d.row_id AS department_id,

        COALESCE(
          d.department_name,
          'Others'
        ) AS department_name

      FROM ${orderTable} o

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id

      LEFT JOIN ${sweetTable} sw
        ON sw.row_id = oi.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = oi.counter_id

      LEFT JOIN ${categoryTable} cat
        ON cat.row_id = sw.category_id

      LEFT JOIN ${departmentTable} d
        ON d.row_id = cat.department_id

      WHERE
        o.row_id = '${safeOrderId}'

      ORDER BY
        c.counter_name ASC,
        cat.category_name ASC,
        sw.sweet_name ASC
    `);

    const data = result.data || [];

    // =====================================================
    // ORDER NOT FOUND
    // =====================================================

    if (data.length === 0) {
      return res.status(404).send("No order found");
    }

    const order = data[0];

    // =====================================================
    // ORDER DISPLAY ID
    // =====================================================

    const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(6, "0")}`;

    // =====================================================
    // DATE
    // =====================================================

    function formatDate(value) {
      if (!value) {
        return "-";
      }

      try {
        return new Date(value).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
      } catch (error) {
        return "-";
      }
    }

    const orderDate = formatDate(order.order_date);

    // =====================================================
    // SHOP ADDRESS
    // =====================================================

    const shopAddressParts = [
      order.shop_address,
      order.city,
      order.state,
    ].filter(Boolean);

    const shopAddress =
      shopAddressParts.length > 0 ? shopAddressParts.join(", ") : "-";

    // =====================================================
    // FILE SETUP
    // =====================================================

    const BASE_UPLOAD_PATH = "/home/uploads";

    const folder = path.join(BASE_UPLOAD_PATH, "OrderRequests");

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, {
        recursive: true,
      });
    }

    const fileName = `OrderRequest_${Date.now()}.pdf`;

    const filePath = path.join(folder, fileName);

    // =====================================================
    // A5 PAGE SETTINGS
    // =====================================================

    const PAGE_WIDTH = 419.53;
    const PAGE_HEIGHT = 595.28;

    const MARGIN = 28;

    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

    // =====================================================
    // CREATE PDF
    // =====================================================

    const doc = new PDFDocument({
      size: "A5",

      margins: {
        top: MARGIN,
        bottom: MARGIN,
        left: MARGIN,
        right: MARGIN,
      },

      autoFirstPage: true,

      info: {
        Title: `Order Request ${orderDisplayId}`,

        Author: COMPANY_NAME,

        Subject: "Order Request",
      },
    });

    const writeStream = fs.createWriteStream(filePath);

    doc.pipe(writeStream);

    // =====================================================
    // HELPERS
    // =====================================================

    function safeText(value, fallback = "-") {
      if (
        value === null ||
        value === undefined ||
        String(value).trim() === ""
      ) {
        return fallback;
      }

      return String(value);
    }

    function getHSN(item) {
      return item.hsn_code || item.hsn || item.hsnCode || "-";
    }

    function formatQuantity(value) {
      const qty = Number(value || 0);

      if (Number.isNaN(qty)) {
        return "0";
      }

      return qty;
    }

    // =====================================================
    // HEADER
    // =====================================================

    function drawHeader() {
      const startY = doc.y;

      // ===================================================
      // TOP HEADER BOX
      // ===================================================

      doc.rect(MARGIN, startY, CONTENT_WIDTH, 30).lineWidth(0.8).stroke();

      // ===================================================
      // GSTIN
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + 8, startY + 10, {
          width: 120,
        });

      // ===================================================
      // DELIVERY CHALLAN
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .fillColor("#000000")
        .text("Order Request", MARGIN + 125, startY + 4, {
          width: 230,
          align: "center",
        });

      // ===================================================
      // FOR MOVEMENT OF GOODS
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(7)
        .fillColor("#000000")
        .text("FOR MOVEMENT OF GOODS", MARGIN + 125, startY + 19, {
          width: 230,
          align: "center",
        });

      // ===================================================
      // COMPANY HEADER
      // ===================================================

      const companyTop = startY + 39;

      // ===================================================
      // LOGO - LEFT SIDE
      // ===================================================

      if (fs.existsSync(LOGO_PATH)) {
        try {
          /*
           * Rectangular Jodhpur Sweets logo.
           * No circular clipping.
           */

          doc.image(LOGO_PATH, MARGIN + 8, companyTop + 2, {
            width: 62,
            height: 68,
          });
        } catch (logoError) {
          console.log("Logo loading error:", logoError);
        }
      } else {
        console.log("Logo not found:", LOGO_PATH);
      }

      // ===================================================
      // COMPANY TEXT AREA
      // ===================================================

      /*
       * Logo occupies left side.
       * Company text starts after logo.
       */

      const companyX = MARGIN + 68;

      const companyWidth = CONTENT_WIDTH - 68;

      // ===================================================
      // COMPANY NAME
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(19)
        .fillColor("#000000")
        .text(COMPANY_NAME, companyX, companyTop + 3, {
          width: companyWidth,
          align: "center",
        });

      // ===================================================
      // REGD OFFICE
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_REGD_OFFICE, companyX, companyTop + 30, {
          width: companyWidth,
          align: "center",
        });

      // ===================================================
      // FACTORY
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_FACTORY, companyX, companyTop + 40, {
          width: companyWidth,
          align: "center",
        });

      // ===================================================
      // COMPANY ADDRESS
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(COMPANY_ADDRESS, companyX, companyTop + 50, {
          width: companyWidth,
          align: "center",
        });

      // ===================================================
      // EMAIL / PHONE
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#000000")
        .text(
          `Email : ${COMPANY_EMAIL}    PHONE : ${COMPANY_PHONE}`,
          companyX,
          companyTop + 60,
          {
            width: companyWidth,
            align: "center",
          },
        );

      // ===================================================
      // HEADER BOTTOM LINE
      // ===================================================

      const bottomY = companyTop + 78;

      doc
        .moveTo(MARGIN, bottomY)
        .lineTo(PAGE_WIDTH - MARGIN, bottomY)
        .lineWidth(0.8)
        .stroke();

      doc.y = bottomY + 8;
    }

    // =====================================================
    // ORDER INFORMATION
    // =====================================================

    function drawOrderInformation() {
      const topY = doc.y;

      const leftWidth = CONTENT_WIDTH / 2;

      const rightWidth = CONTENT_WIDTH / 2;

      // ===================================================
      // DELIVERY CHALLAN NUMBER
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Order Request No. :", MARGIN + 4, topY, {
          continued: true,
        });

      doc.font("Helvetica").text(` ${orderDisplayId}`);

      // ===================================================
      // DATE
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`Date : ${orderDate}`, MARGIN + leftWidth, topY, {
          width: rightWidth - 4,
          align: "right",
        });

      doc.y = topY + 18;

      // ===================================================
      // FROM
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("From :", MARGIN + 4, doc.y, {
          continued: true,
        });

      doc.font("Helvetica").text(` ${COMPANY_NAME}`);

      // ===================================================
      // TO
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("To :", MARGIN + leftWidth, topY + 18, {
          continued: true,
        });

      doc.font("Helvetica").text(` ${safeText(order.shop_name)}`);

      doc.y = topY + 36;

      // ===================================================
      // COMPANY GSTIN
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + 4, doc.y);

      // ===================================================
      // SHOP ADDRESS
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Address :", MARGIN + leftWidth, topY + 36, {
          continued: true,
        });

      doc.font("Helvetica").text(` ${shopAddress}`, {
        width: rightWidth - 50,
      });

      doc.y = Math.max(doc.y, topY + 54);

      // ===================================================
      // SHOP GSTIN
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`GSTIN : ${COMPANY_GSTIN}`, MARGIN + leftWidth, doc.y);

      doc.moveDown(0.5);

      // ===================================================
      // INFORMATION BOTTOM LINE
      // ===================================================

      const bottomY = doc.y + 3;

      doc
        .moveTo(MARGIN, bottomY)
        .lineTo(PAGE_WIDTH - MARGIN, bottomY)
        .lineWidth(0.7)
        .stroke();

      doc.y = bottomY + 8;
    }

    // =====================================================
    // TABLE CONFIGURATION
    // =====================================================

    /*
      A4 table:

      S.No.   = 40
      Product = 285
      HSN     = 110
      Qty     = remaining width

      Qty automatically finishes exactly
      at the table right border.
    */

    const SERIAL_WIDTH = 38;

    const PRODUCT_WIDTH = 175;

    const HSN_WIDTH = 85;

    const QTY_WIDTH = CONTENT_WIDTH - SERIAL_WIDTH - PRODUCT_WIDTH - HSN_WIDTH;

    const TABLE_WIDTH = SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH + QTY_WIDTH;

    const HEADER_HEIGHT = 25;

    // =====================================================
    // DRAW TABLE HEADER
    // =====================================================

    function drawTableHeader() {
      const y = doc.y;

      // ===================================================
      // OUTER BORDER
      // ===================================================

      doc.rect(MARGIN, y, TABLE_WIDTH, HEADER_HEIGHT).lineWidth(0.7).stroke();

      // ===================================================
      // S.NO / PRODUCT
      // ===================================================

      let x = MARGIN + SERIAL_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // PRODUCT / HSN
      // ===================================================

      x += PRODUCT_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // HSN / QTY
      // ===================================================

      x += HSN_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + HEADER_HEIGHT)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // HEADER TEXT
      // ===================================================

      doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");

      // S.No.

      doc.text("S.No.", MARGIN, y + 8, {
        width: SERIAL_WIDTH,
        align: "center",
      });

      // Product

      doc.text("Product", MARGIN + SERIAL_WIDTH, y + 8, {
        width: PRODUCT_WIDTH,
        align: "center",
      });

      // HSN

      doc.text("HSN", MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH, y + 8, {
        width: HSN_WIDTH,
        align: "center",
      });

      // Qty

      doc.text(
        "Qty.",
        MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH,
        y + 8,
        {
          width: QTY_WIDTH,
          align: "center",
        },
      );

      doc.y = y + HEADER_HEIGHT;
    }

    // =====================================================
    // DRAW ITEM ROW
    // =====================================================

    function drawItemRow(item, index, rowHeight) {
      const y = doc.y;

      // ===================================================
      // OUTER ROW
      // ===================================================

      doc.rect(MARGIN, y, TABLE_WIDTH, rowHeight).lineWidth(0.5).stroke();

      // ===================================================
      // S.NO / PRODUCT
      // ===================================================

      let x = MARGIN + SERIAL_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      // ===================================================
      // PRODUCT / HSN
      // ===================================================

      x += PRODUCT_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      // ===================================================
      // HSN / QTY
      // ===================================================

      x += HSN_WIDTH;

      doc
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .lineWidth(0.4)
        .stroke();

      // ===================================================
      // SERIAL NUMBER
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(String(index + 1), MARGIN, y + 7, {
          width: SERIAL_WIDTH,
          align: "center",
        });

      // ===================================================
      // PRODUCT
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(safeText(item.sweet_name), MARGIN + SERIAL_WIDTH + 8, y + 7, {
          width: PRODUCT_WIDTH - 16,

          ellipsis: true,

          lineBreak: false,
        });

      // ===================================================
      // HSN
      // ===================================================

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(
          safeText(getHSN(item)),
          MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH,
          y + 7,
          {
            width: HSN_WIDTH,

            align: "center",

            ellipsis: true,

            lineBreak: false,
          },
        );

      // ===================================================
      // QUANTITY
      // ===================================================

      // const quantityText = formatQuantity(item.quantity);
      const quantity = formatQuantity(item.quantity);

      const quantityText =
        item.unit && item.unit !== "-" ? `${quantity} ${item.unit}` : quantity;

      const qtyX = MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH;

      /*
       * IMPORTANT:
       *
       * Quantity has 5px padding
       * on both sides.
       *
       * This prevents quantity text
       * from touching the table line.
       */

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#000000")
        .text(quantityText, qtyX + 5, y + 7, {
          width: QTY_WIDTH - 10,

          align: "center",

          lineBreak: false,
        });

      doc.y = y + rowHeight;
    }

    // =====================================================
    // DRAW TOTAL
    // =====================================================

    function drawTotal(total) {
      const y = doc.y;

      const totalHeight = 28;

      // ===================================================
      // OUTER TOTAL BOX
      // ===================================================

      doc.rect(MARGIN, y, TABLE_WIDTH, totalHeight).lineWidth(0.7).stroke();

      // ===================================================
      // QTY COLUMN
      // ===================================================

      const qtyX = MARGIN + SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH;

      doc
        .moveTo(qtyX, y)
        .lineTo(qtyX, y + totalHeight)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // NET TOTAL LABEL
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#000000")
        .text("Net Total", MARGIN, y + 9, {
          width: SERIAL_WIDTH + PRODUCT_WIDTH + HSN_WIDTH - 8,

          align: "right",
        });

      // ===================================================
      // TOTAL QUANTITY
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#000000")
        .text(formatQuantity(total), qtyX + 5, y + 8, {
          width: QTY_WIDTH - 10,

          align: "center",

          lineBreak: false,
        });

      doc.y = y + totalHeight;
    }

    // =====================================================
    // RECEIVER / SIGNATURE
    // =====================================================

    function drawReceiverSection() {
      const topY = doc.y + 12;

      const boxHeight = 82;

      // ===================================================
      // OUTER BOX
      // ===================================================

      doc.rect(MARGIN, topY, CONTENT_WIDTH, boxHeight).lineWidth(0.7).stroke();

      // ===================================================
      // CENTER LINE
      // ===================================================

      const centerX = MARGIN + CONTENT_WIDTH / 2;

      doc
        .moveTo(centerX, topY)
        .lineTo(centerX, topY + boxHeight)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // RECEIVER NAME
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text("Receiver Name", MARGIN + 8, topY + 12);

      doc
        .moveTo(MARGIN + 90, topY + 20)
        .lineTo(centerX - 12, topY + 20)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // DATE
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Date", MARGIN + 8, topY + 43);

      doc
        .moveTo(MARGIN + 90, topY + 51)
        .lineTo(centerX - 12, topY + 51)
        .lineWidth(0.5)
        .stroke();

      // ===================================================
      // FOR JODHPUR SWEETS
      // ===================================================

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text(`For : ${COMPANY_NAME}`, centerX + 8, topY + 12, {
          width: CONTENT_WIDTH / 2 - 16,
        });

      // ===================================================
      // SIGNATURE LINE
      // ===================================================

      doc
        .moveTo(centerX + 45, topY + 51)
        .lineTo(PAGE_WIDTH - MARGIN - 12, topY + 51)
        .lineWidth(0.5)
        .stroke();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .text("Authorised Signatory", centerX + 8, topY + 58, {
          width: CONTENT_WIDTH / 2 - 16,

          align: "center",
        });

      doc.y = topY + boxHeight;
    }

    // =====================================================
    // START DOCUMENT
    // =====================================================

    drawHeader();

    drawOrderInformation();

    // =====================================================
    // TABLE
    // =====================================================

    drawTableHeader();

    // =====================================================
    // ITEMS
    // =====================================================

    let grandTotal = 0;

    const ROW_HEIGHT = 30;

    data.forEach((item, index) => {
      const qty = Number(item.quantity || 0);

      grandTotal += qty;

      /*
       * Keep enough space for:
       *
       * - Current row
       * - Total
       * - Receiver section
       */

      const requiredSpace = ROW_HEIGHT + 28 + 105;

      // =================================================
      // PAGE BREAK
      // =================================================

      if (doc.y + requiredSpace > PAGE_HEIGHT - MARGIN) {
        doc.addPage({
          size: "A5",

          margins: {
            top: MARGIN,
            bottom: MARGIN,
            left: MARGIN,
            right: MARGIN,
          },
        });

        drawHeader();

        doc
          .font("Helvetica-Bold")
          .fontSize(8)
          .fillColor("#000000")
          .text("Delivery Challan - Continued", MARGIN, doc.y);

        doc.moveDown(0.5);

        drawTableHeader();
      }

      drawItemRow(item, index, ROW_HEIGHT);
    });

    // =====================================================
    // TOTAL PAGE CHECK
    // =====================================================

    if (doc.y + 28 + 105 > PAGE_HEIGHT - MARGIN) {
      doc.addPage({
        size: "A4",

        margins: {
          top: MARGIN,
          bottom: MARGIN,
          left: MARGIN,
          right: MARGIN,
        },
      });

      drawHeader();

      doc
        .font("Helvetica-Bold")
        .fontSize(8)
        .fillColor("#000000")
        .text("Delivery Challan - Summary", MARGIN, doc.y);

      doc.moveDown(0.5);
    }

    // =====================================================
    // NET TOTAL
    // =====================================================

    drawTotal(grandTotal);

    // =====================================================
    // RECEIVER / SIGNATURE
    // =====================================================

    drawReceiverSection();

    // =====================================================
    // END PDF
    // =====================================================

    doc.end();

    // =====================================================
    // RESPONSE
    // =====================================================

    writeStream.on("finish", () => {
      const fileUrl = `/uploads/OrderRequests/${fileName}`;

      const serverUrl = "https://api.joswee.cloud";

      return libFunc.sendResponse(res, {
        status: 0,

        msg: "Delivery challan PDF generated successfully",

        filePath: serverUrl + fileUrl,
      });
    });

    writeStream.on("error", (error) => {
      console.log("Order PDF write error:", error);

      if (!res.headersSent) {
        return res.status(500).send("Error writing order PDF");
      }
    });
  } catch (error) {
    console.log("downloadOrderRequestPDF error:", error);

    if (!res.headersSent) {
      return res.status(500).send("Error generating order request PDF");
    }
  }
}

async function getDashboardData(req, res) {
  try {
    const user = req.data;

    const shopTable = schema + ".shops";
    const userTable = schema + ".users";
    const orderTable = schema + ".orders";
    const inventoryTable = schema + ".inventory";
    const requestTable = schema + ".counter_requests";
    const counterTable = schema + ".counters";

    let response = {};

    // 🔴 ================= ADMIN =================
    if (user.user_role === "ADMIN") {
      const [shops, users, orders, lowStock, suppliers] = await Promise.all([
        db_query.customQuery(`SELECT COUNT(*) FROM ${shopTable}`),
        db_query.customQuery(`SELECT COUNT(*) FROM ${userTable}`),
        db_query.customQuery(`SELECT COUNT(*) FROM ${orderTable}`),
        db_query.customQuery(
          `SELECT COUNT(*) FROM ${inventoryTable} WHERE quantity::int <= min_stock`,
        ),
        db_query.customQuery(`SELECT COUNT(*) FROM ${schema}.suppliers`),
      ]);

      response = {
        role: "ADMIN",
        cards: {
          total_shops: shops.data[0].count,
          total_users: users.data[0].count,
          total_orders: orders.data[0].count,
          total_suppliers: suppliers.data[0].count,
          low_stock_items: lowStock.data[0].count,
        },
      };
    }

    // 🟠 ================= SHOP ADMIN =================
    if (user.user_role === "SHOP_ADMIN") {
      const shopId = user.shopId;

      const [
        totalStock,
        lowStock,
        pendingRequests,
        orders,
        counters,
        recentOrders,
      ] = await Promise.all([
        db_query.customQuery(`
            SELECT COALESCE(SUM(quantity::int),0) AS total 
            FROM ${inventoryTable} i
            JOIN ${counterTable} c ON c.row_id = i.counter_id
            WHERE c.shop_id = '${shopId}'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${inventoryTable} i
            JOIN ${counterTable} c ON c.row_id = i.counter_id
            WHERE c.shop_id = '${shopId}'
            AND i.quantity::int <= i.min_stock
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${requestTable} r
            JOIN ${counterTable} c ON c.row_id = r.counter_id
            WHERE c.shop_id = '${shopId}'
            AND r.status = 'PENDING'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${orderTable}
            WHERE shop_id = '${shopId}'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${counterTable}
            WHERE shop_id = '${shopId}'
          `),

        db_query.customQuery(`
            SELECT row_id, order_status, order_date
            FROM ${orderTable}
            WHERE shop_id = '${shopId}'
            ORDER BY order_date DESC
            LIMIT 5
          `),
      ]);

      response = {
        role: "SHOP_ADMIN",
        cards: {
          total_stock: totalStock.data[0].total,
          low_stock: lowStock.data[0].count,
          pending_requests: pendingRequests.data[0].count,
          total_orders: orders.data[0].count,
          total_counters: counters.data[0].count,
        },
        recent_orders: recentOrders.data,
      };
    }

    // 🟡 ================= COUNTER USER =================
    if (user.user_role === "COUNTER_USER") {
      const counterId = user.counterId;

      const [stock, lowStock, myRequests, pendingReq, recentTxn] =
        await Promise.all([
          db_query.customQuery(`
            SELECT COALESCE(SUM(quantity::int),0) AS total
            FROM ${inventoryTable}
            WHERE counter_id = '${counterId}'
          `),

          db_query.customQuery(`
            SELECT COUNT(*) FROM ${inventoryTable}
            WHERE counter_id = '${counterId}'
            AND quantity::int <= min_stock
          `),

          db_query.customQuery(`
            SELECT COUNT(*) FROM ${requestTable}
            WHERE counter_id = '${counterId}'
          `),

          db_query.customQuery(`
            SELECT COUNT(*) FROM ${requestTable}
            WHERE counter_id = '${counterId}'
            AND status = 'PENDING'
          `),

          db_query.customQuery(`
            SELECT sweet_id, quantity, transaction_type, cr_on
            FROM ${schema}.stock_transactions
            WHERE counter_id = '${counterId}'
            ORDER BY cr_on DESC
            LIMIT 5
          `),
        ]);

      response = {
        role: "COUNTER_USER",
        cards: {
          available_stock: stock.data[0].total,
          low_stock: lowStock.data[0].count,
          my_requests: myRequests.data[0].count,
          pending_requests: pendingReq.data[0].count,
        },
        recent_transactions: recentTxn.data,
      };
    }

    // 🟢 ================= SUPPLIER =================
    if (user.user_role === "SUPPLIER") {
      const supplierId = user.supplierId;

      const [
        totalOrders,
        pendingOrders,
        acceptedOrders,
        dispatched,
        recentOrders,
      ] = await Promise.all([
        db_query.customQuery(`
            SELECT COUNT(*) FROM ${orderTable}
            WHERE supplier_id = '${supplierId}'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${orderTable}
            WHERE supplier_id = '${supplierId}'
            AND order_status = 'PENDING'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${orderTable}
            WHERE supplier_id = '${supplierId}'
            AND order_status = 'ACCEPTED'
          `),

        db_query.customQuery(`
            SELECT COUNT(*) FROM ${orderTable}
            WHERE supplier_id = '${supplierId}'
            AND order_status = 'DISPATCHED'
          `),

        db_query.customQuery(`
            SELECT row_id, order_status, order_date
            FROM ${orderTable}
            WHERE supplier_id = '${supplierId}'
            ORDER BY order_date DESC
            LIMIT 5
          `),
      ]);

      response = {
        role: "SUPPLIER",
        cards: {
          total_orders: totalOrders.data[0].count,
          pending_orders: pendingOrders.data[0].count,
          accepted_orders: acceptedOrders.data[0].count,
          dispatched_orders: dispatched.data[0].count,
        },
        recent_orders: recentOrders.data,
      };
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Dashboard data fetched successfully",
      data: response,
    });
  } catch (error) {
    console.log("getDashboardData error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function getDashboardFull(req, res) {
  try {
    const user = req.user;

    const shopTable = schema + ".shops";
    const orderTable = schema + ".orders";
    const inventoryTable = schema + ".inventory";
    const requestTable = schema + ".counter_requests";

    let data = {
      role: user.user_role,
      cards: {},
      tables: {},
      charts: {},
    };

    // ================= 🔴 ADMIN =================
    if (user.user_role === "ADMIN") {
      const totalShops = await db_query.customQuery(
        `SELECT COUNT(*) FROM ${shopTable}`,
      );
      const totalOrders = await db_query.customQuery(
        `SELECT COUNT(*) FROM ${orderTable}`,
      );

      const recentOrders = await db_query.customQuery(`
        SELECT o.row_id, o.order_status, o.order_date, s.shop_name
        FROM ${orderTable} o
        LEFT JOIN ${shopTable} s ON s.row_id = o.shop_id
        ORDER BY o.order_date DESC LIMIT 5
      `);

      const monthlyOrders = await db_query.customQuery(`
        SELECT TO_CHAR(order_date, 'Mon') AS month, COUNT(*)::int AS count
        FROM ${orderTable}
        GROUP BY month
      `);

      data.cards = {
        total_shops: totalShops.data[0].count,
        total_orders: totalOrders.data[0].count,
      };

      data.tables = {
        recent_orders: recentOrders.data,
      };

      data.charts = {
        monthly_orders: monthlyOrders.data,
      };
    }

    // ================= 🟠 SHOP ADMIN =================
    if (user.user_role === "SHOP_ADMIN") {
      const shopId = user.shop_id;

      const totalStock = await db_query.customQuery(`
        SELECT COALESCE(SUM(i.quantity::int),0) AS total
        FROM ${inventoryTable} i
        JOIN ${schema}.counters c ON c.row_id = i.counter_id
        WHERE c.shop_id = '${shopId}'
      `);

      const lowStockItems = await db_query.customQuery(`
        SELECT s.sweet_name, i.quantity, i.min_stock
        FROM ${inventoryTable} i
        JOIN ${schema}.counters c ON c.row_id = i.counter_id
        JOIN ${schema}.sweets s ON s.row_id = i.sweet_id
        WHERE c.shop_id = '${shopId}'
        AND i.quantity::int <= i.min_stock
      `);

      const requests = await db_query.customQuery(`
        SELECT r.row_id, r.quantity, r.status, s.sweet_name
        FROM ${requestTable} r
        JOIN ${schema}.sweets s ON s.row_id = r.sweet_id
        JOIN ${schema}.counters c ON c.row_id = r.counter_id
        WHERE c.shop_id = '${shopId}'
        ORDER BY r.cr_on DESC LIMIT 5
      `);

      const orders = await db_query.customQuery(`
        SELECT row_id, order_status, order_date
        FROM ${orderTable}
        WHERE shop_id = '${shopId}'
        ORDER BY order_date DESC LIMIT 5
      `);

      data.cards = {
        total_stock: totalStock.data[0].total,
        low_stock: lowStockItems.data.length,
        pending_requests: requests.data.filter((r) => r.status === "PENDING")
          .length,
      };

      data.tables = {
        low_stock_items: lowStockItems.data,
        recent_requests: requests.data,
        recent_orders: orders.data,
      };
    }

    // ================= 🟡 COUNTER USER =================
    if (user.user_role === "COUNTER_USER") {
      const counterId = user.counter_id;

      const stock = await db_query.customQuery(`
        SELECT s.sweet_name, i.quantity
        FROM ${inventoryTable} i
        JOIN ${schema}.sweets s ON s.row_id = i.sweet_id
        WHERE i.counter_id = '${counterId}'
      `);

      const requests = await db_query.customQuery(`
        SELECT r.row_id, r.quantity, r.status, s.sweet_name
        FROM ${requestTable} r
        JOIN ${schema}.sweets s ON s.row_id = r.sweet_id
        WHERE r.counter_id = '${counterId}'
        ORDER BY r.cr_on DESC LIMIT 5
      `);

      data.cards = {
        total_items: stock.data.length,
        total_requests: requests.data.length,
      };

      data.tables = {
        inventory: stock.data,
        my_requests: requests.data,
      };
    }

    // ================= 🟢 SUPPLIER =================
    if (user.user_role === "SUPPLIER") {
      const supplierId = user.supplier_id;

      const orders = await db_query.customQuery(`
        SELECT o.row_id, o.order_status, o.order_date, sh.shop_name
        FROM ${orderTable} o
        LEFT JOIN ${schema}.shops sh ON sh.row_id = o.shop_id
        WHERE o.supplier_id = '${supplierId}'
        ORDER BY o.order_date DESC LIMIT 5
      `);

      const statusChart = await db_query.customQuery(`
        SELECT order_status, COUNT(*)::int AS count
        FROM ${orderTable}
        WHERE supplier_id = '${supplierId}'
        GROUP BY order_status
      `);

      data.cards = {
        total_orders: orders.data.length,
      };

      data.tables = {
        recent_orders: orders.data,
      };

      data.charts = {
        order_status: statusChart.data,
      };
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Dashboard loaded",
      data,
    });
  } catch (error) {
    console.log("Dashboard Error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createNotification(user_id, title, message) {
  console.log("data", user_id, title, message);
  try {
    await db_query.addData(`${schema}.notifications`, {
      row_id: libFunc.randomid(),
      user_id,
      title,
      message,
    });
  } catch (err) {
    console.log("Notification error:", err);
  }
}

// async function getNotifications(req, res) {
//   try {
//     const user = req.data;

//     const result = await db_query.customQuery(`
//       SELECT row_id, title, message, is_read, cr_on
//       FROM ${schema}.notifications
//       WHERE user_id = '${user.row_id}'
//       ORDER BY cr_on DESC
//       LIMIT 20
//     `);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       data: result.data,
//     });
//   } catch (error) {
//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Error fetching notifications",
//     });
//   }
// }

// async function getNotifications(req, res) {
//   try {
//     const user = req.data;

//     const result = await db_query.customQuery(`
//       SELECT row_id, title, message, is_read, cr_on
//       FROM ${schema}.notifications
//       WHERE user_id = '${user.row_id}'
//       ORDER BY cr_on DESC
//       LIMIT 20
//     `);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       data: result.data,
//     });
//   } catch (error) {
//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Error fetching notifications",
//     });
//   }
// }

// test 1
// async function getAllCounterRequestsByShop(req, res) {
//   try {
//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";

//     const user = req.data;

//     // ✅ Filters
//     const { status, shop_id } = req.data || {};

//     // 🔒 Role validation
//     if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     // 🔹 Dynamic WHERE
//     let where = "";

//     // ✅ SHOP_ADMIN → only own shop data
//     if (user.user_role === "SHOP_ADMIN") {
//       const shopId = user.shop_id || user.shopId;

//       if (!shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Invalid shop",
//         });
//       }

//       where = `WHERE c.shop_id = '${shopId}'`;
//     }

//     // ✅ ADMIN → shop wise data only
//     if (user.user_role === "ADMIN") {
//       if (!shop_id) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "shop_id is required",
//         });
//       }

//       where = `WHERE c.shop_id = '${shop_id}'`;
//     }

//     // ✅ Status filter
//     if (status) {
//       if (where) {
//         where += ` AND r.status = '${status}'`;
//       } else {
//         where = `WHERE r.status = '${status}'`;
//       }
//     }

//     // 🔹 Query
//     const result = await db_query.customQuery(`
//       SELECT
//         r.row_id,

//         -- Counter requested quantity
//         r.quantity AS requested_quantity,

//         -- Supplier supplied quantity
//         COALESCE(
//           SUM(oi.supplied_quantity),
//           0
//         ) AS supplied_quantity,

//         -- Remaining pending quantity
//         GREATEST(
//           r.quantity - COALESCE(SUM(oi.supplied_quantity), 0),
//           0
//         ) AS pending_quantity,

//         r.status,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id AS counter_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       LEFT JOIN ${orderItemTable} oi
//         ON oi.counter_id = r.counter_id
//         AND oi.sweet_id = r.sweet_id

//       ${where}

//       GROUP BY
//         r.row_id,
//         r.quantity,
//         r.status,
//         r.cr_on,

//         s.row_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       ORDER BY r.cr_on DESC
//     `);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Shop counter requests fetched successfully",
//       data: result.data || [],
//     });
//   } catch (error) {
//     console.log("getAllCounterRequestsByShop error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// async function getAllCounterRequestsByShop(req, res) {
//   try {
//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";

//     const user = req.data;

//     // ✅ Filters
//     const { status, shop_id } = req.data || {};

//     // 🔒 Role validation
//     if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     // 🔹 Dynamic WHERE
//     let where = "";

//     // ✅ SHOP_ADMIN → only own shop data
//     if (user.user_role === "SHOP_ADMIN") {
//       const shopId = user.shop_id || user.shopId;

//       if (!shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Invalid shop",
//         });
//       }

//       where = `WHERE c.shop_id = '${shopId}'`;
//     }

//     // ✅ ADMIN → shop wise data only
//     if (user.user_role === "ADMIN") {
//       if (!shop_id) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "shop_id is required",
//         });
//       }

//       where = `WHERE c.shop_id = '${shop_id}'`;
//     }

//     // ✅ Status filter
//     if (status) {
//       if (where) {
//         where += ` AND r.status = '${status}'`;
//       } else {
//         where = `WHERE r.status = '${status}'`;
//       }
//     }

//     // 🔹 Query
//     const result = await db_query.customQuery(`
//       SELECT
//         r.row_id,

//         CONCAT('REQ-', r.id) AS requested_order,

//         -- Counter requested quantity
//         r.quantity AS requested_quantity,

//         -- Supplier supplied quantity
//         COALESCE(
//           SUM(oi.supplied_quantity),
//           0
//         ) AS supplied_quantity,

//         -- Remaining pending quantity
//         GREATEST(
//           r.quantity - COALESCE(SUM(oi.supplied_quantity), 0),
//           0
//         ) AS pending_quantity,

//         r.status,

//         -- 🔹 Request group based on cr_on
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id AS counter_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       LEFT JOIN ${orderItemTable} oi
//         ON oi.counter_id = r.counter_id
//         AND oi.sweet_id = r.sweet_id

//       ${where}

//       GROUP BY
//         r.row_id,
//         r.quantity,
//         oi.item_status,
//         r.cr_on,

//         s.row_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       ORDER BY r.cr_on DESC
//     `);

//     console.log("result", result);

//     const requests = result.data || [];

//     // 🔹 Group requests according to cr_on (YYYY-MM-DD HH:MI)
//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,
//           cr_on: groupKey,
//           total_requests: 0,
//           total_requested_quantity: 0,
//           total_supplied_quantity: 0,
//           total_pending_quantity: 0,
//           requests: [],
//         };
//       }

//       groupedRequests[groupKey].total_requests += 1;

//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0,
//       );

//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.supplied_quantity || 0,
//       );

//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.pending_quantity || 0,
//       );

//       groupedRequests[groupKey].requests.push(item);
//     });

//     // 🔹 Convert object → array
//     const data = Object.values(groupedRequests);

//     console.log("data", data.requests);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Shop counter requests fetched successfully",
//       data,
//     });
//   } catch (error) {
//     console.log("getAllCounterRequestsByShop error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// async function getAllCounterRequestsByShop(req, res) {
//   try {
//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";

//     const user = req.data;

//     // Filters
//     const { status, shop_id } = req.data || {};

//     // Role validation
//     if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     // Dynamic WHERE
//     let where = "";

//     // SHOP_ADMIN → only own shop data
//     if (user.user_role === "SHOP_ADMIN") {
//       const shopId = user.shop_id || user.shopId;

//       if (!shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Invalid shop",
//         });
//       }

//       where = `WHERE c.shop_id = '${shopId}'`;
//     }

//     // ADMIN → shop wise data
//     if (user.user_role === "ADMIN") {
//       if (!shop_id) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "shop_id is required",
//         });
//       }

//       where = `WHERE c.shop_id = '${shop_id}'`;
//     }

//     // Status filter
//     if (status) {
//       if (where) {
//         where += ` AND r.status = '${status}'`;
//       } else {
//         where = `WHERE r.status = '${status}'`;
//       }
//     }

//     // Query
//     const result = await db_query.customQuery(`
//       SELECT
//         r.row_id,

//         CONCAT('REQ-', r.id) AS requested_order,

//         -- Requested quantity
//         r.quantity AS requested_quantity,

//         -- Supplied quantity
//         COALESCE(oi.supplied_quantity, 0) AS supplied_quantity,

//         -- Pending quantity
//         GREATEST(
//           r.quantity - COALESCE(oi.supplied_quantity, 0),
//           0
//         ) AS pending_quantity,

//         r.status,

//         -- Request group
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id AS counter_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       LEFT JOIN ${orderItemTable} oi
//         ON oi.counter_id = r.counter_id
//         AND oi.sweet_id = r.sweet_id

//       ${where}

//       GROUP BY
//         r.row_id,
//         r.quantity,
//         oi.supplied_quantity,
//         r.status,
//         r.cr_on,

//         s.row_id,
//         s.sweet_name,
//         s.unit,

//         c.row_id,
//         c.counter_name,
//         c.location,
//         c.shop_id

//       ORDER BY r.cr_on DESC
//     `);

//     console.log("result", result);

//     const requests = result.data || [];

//     // Group requests according to request time
//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,
//           cr_on: groupKey,
//           total_requests: 0,
//           total_requested_quantity: 0,
//           total_supplied_quantity: 0,
//           total_pending_quantity: 0,
//           requests: [],
//         };
//       }

//       groupedRequests[groupKey].total_requests += 1;

//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0
//       );

//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.supplied_quantity || 0
//       );

//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.pending_quantity || 0
//       );

//       groupedRequests[groupKey].requests.push(item);
//     });

//     // Convert object → array
//     const data = Object.values(groupedRequests);

//     console.log("data", data);

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Shop counter requests fetched successfully",
//       data,
//     });

//   } catch (error) {
//     console.log("getAllCounterRequestsByShop error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

// old
// async function getAllCounterRequestsByShop(req, res) {
//   try {
//     const requestTable = schema + ".counter_requests";
//     const counterTable = schema + ".counters";
//     const sweetTable = schema + ".sweets";
//     const orderItemTable = schema + ".order_items";

//     const user = req.data;

//     // Filters
//     const { status, shop_id } = req.data || {};

//     // =====================================
//     // ROLE VALIDATION
//     // =====================================

//     if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Access denied",
//       });
//     }

//     // =====================================
//     // DYNAMIC WHERE
//     // =====================================

//     let conditions = [];

//     // =====================================
//     // SHOP_ADMIN
//     // Only own shop
//     // =====================================

//     if (user.user_role === "SHOP_ADMIN") {
//       const shopId = user.shopId;

//       if (!shopId) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Shop ID not found in token",
//         });
//       }

//       conditions.push(`c.shop_id = '${shopId}'`);
//     }

//     // =====================================
//     // ADMIN
//     // Shop wise data
//     // =====================================

//     if (user.user_role === "ADMIN") {
//       if (!shop_id) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "shop_id is required",
//         });
//       }

//       conditions.push(`c.shop_id = '${shop_id.trim()}'`);
//     }

//     // =====================================
//     // STATUS FILTER
//     // =====================================

//     if (status) {
//       conditions.push(`r.status = '${status.trim()}'`);
//     }

//     const whereClause =
//       conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

//     // =====================================
//     // FETCH REQUESTS
//     // =====================================

//     const result = await db_query.customQuery(`
//       SELECT

//         r.row_id,

//         CONCAT('REQ-', r.id) AS requested_order,

//         -- Request details
//         r.quantity AS requested_quantity,

//         r.status AS request_status,

//         -- Order item details
//         COALESCE(
//           oi.item_status,
//           'PENDING'
//         ) AS item_status,

//         COALESCE(
//           oi.supplied_quantity,
//           0
//         ) AS supplied_quantity,

//         GREATEST(
//           r.quantity -
//           COALESCE(oi.supplied_quantity, 0),
//           0
//         ) AS pending_quantity,

//         oi.order_id,

//         oi.reject_reason,

//         -- Request dates
//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI'
//         ) AS request_group,

//         TO_CHAR(
//           r.cr_on,
//           'YYYY-MM-DD HH24:MI:SS'
//         ) AS cr_on,

//         -- Sweet
//         s.row_id AS sweet_id,
//         s.sweet_name,
//         s.unit,

//         -- Counter
//         c.row_id AS counter_id,
//         c.counter_name,
//         c.location,

//         -- Shop
//         c.shop_id

//       FROM ${requestTable} r

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = r.counter_id

//       LEFT JOIN ${sweetTable} s
//         ON s.row_id = r.sweet_id

//       -- IMPORTANT:
//       -- Exact request → exact order item
//       LEFT JOIN ${orderItemTable} oi
//         ON oi.request_id = r.row_id

//       ${whereClause}

//       ORDER BY r.cr_on DESC
//     `);

//     console.log("getAllCounterRequestsByShop result:", result);

//     const requests = result.data || [];

//     // =====================================
//     // GROUP BY REQUEST TIME
//     // =====================================

//     const groupedRequests = {};

//     requests.forEach((item) => {
//       const groupKey = item.request_group;

//       if (!groupedRequests[groupKey]) {
//         groupedRequests[groupKey] = {
//           request_group: groupKey,

//           cr_on: groupKey,

//           total_requests: 0,

//           total_requested_quantity: 0,

//           total_supplied_quantity: 0,

//           total_pending_quantity: 0,

//           requests: [],
//         };
//       }

//       // Total requests
//       groupedRequests[groupKey].total_requests += 1;

//       // Requested quantity
//       groupedRequests[groupKey].total_requested_quantity += Number(
//         item.requested_quantity || 0,
//       );

//       // Supplied quantity
//       groupedRequests[groupKey].total_supplied_quantity += Number(
//         item.supplied_quantity || 0,
//       );

//       // Pending quantity
//       groupedRequests[groupKey].total_pending_quantity += Number(
//         item.pending_quantity || 0,
//       );

//       // Individual request
//       groupedRequests[groupKey].requests.push(item);
//     });

//     // =====================================
//     // OBJECT → ARRAY
//     // =====================================

//     const data = Object.values(groupedRequests);

//     console.log("Grouped request data:", data);

//     // =====================================
//     // RESPONSE
//     // =====================================

//     return libFunc.sendResponse(res, {
//       status: 0,

//       msg: "Shop counter requests fetched successfully",

//       data,
//     });
//   } catch (error) {
//     console.log("getAllCounterRequestsByShop error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,

//       msg: "Something went wrong",

//       error: error.message,
//     });
//   }
// }

async function getAllCounterRequestsByShop(req, res) {
  try {
    const requestTable = schema + ".counter_requests";
    const counterTable = schema + ".counters";
    const sweetTable = schema + ".sweets";
    const orderItemTable = schema + ".order_items";
    const orderTable = schema + ".orders";
    const chalanTable = schema + ".chalans";

    const user = req.data;

    // Filters
    const { status, shop_id } = req.data || {};

    // =====================================
    // ROLE VALIDATION
    // =====================================

    if (user.user_role !== "SHOP_ADMIN" && user.user_role !== "ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // DYNAMIC WHERE
    // =====================================

    let conditions = [];

    // =====================================
    // SHOP_ADMIN
    // =====================================

    if (user.user_role === "SHOP_ADMIN") {
      const shopId = user.shopId;

      if (!shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      conditions.push(`c.shop_id = '${shopId}'`);
    }

    // =====================================
    // ADMIN
    // =====================================

    if (user.user_role === "ADMIN") {
      if (!shop_id) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "shop_id is required",
        });
      }

      conditions.push(`c.shop_id = '${shop_id.trim()}'`);
    }

    // =====================================
    // STATUS FILTER
    // =====================================

    if (status) {
      conditions.push(`r.status = '${status.trim()}'`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // =====================================
    // FETCH REQUESTS
    // =====================================

    const result = await db_query.customQuery(`
      SELECT

        r.row_id,

        CONCAT('REQ-', r.id) AS requested_order,

        -- =====================================
        -- REQUEST DETAILS
        -- =====================================

        r.quantity AS requested_quantity,

        r.quantity AS requested_quantity,

/* ADDITIONAL: BASIC QUANTITY + SWEET UNIT */
CONCAT(
  COALESCE(r.basic_quantity, 0)::numeric::integer,
  ' ',
  COALESCE(s.unit, '')
) AS basic_quantity_with_unit,

r.status AS request_status,

        r.status AS request_status,

        -- =====================================
        -- ORIGINAL ORDER ITEM
        -- =====================================

        original_item.order_id,

        original_item.item_status,

        original_item.reject_reason,

        -- =====================================
        -- ORIGINAL VERIFIED SUPPLIED
        -- =====================================

        COALESCE(
          original_item.verified_supplied_quantity,
          0
        ) AS verified_supplied_quantity,

        -- =====================================
        -- REORDER REQUESTED
        -- =====================================

        COALESCE(
          reorder_data.reorder_requested_quantity,
          0
        ) AS reorder_requested_quantity,

        -- =====================================
        -- REORDER COUNT
        -- =====================================

        COALESCE(
          reorder_data.reorder_count,
          0
        ) AS reorder_count,

        -- =====================================
        -- REORDER SUPPLIED
        -- =====================================

        COALESCE(
          reorder_data.reorder_supplied_quantity,
          0
        ) AS reorder_supplied_quantity,

        -- =====================================
        -- ORIGINAL CANCELLED
        -- =====================================

        COALESCE(
          original_item.cancelled_quantity,
          0
        ) AS cancelled_quantity,

        -- =====================================
        -- TOTAL CANCELLED
        -- =====================================

        (
          COALESCE(
            original_item.cancelled_quantity,
            0
          )
          +
          COALESCE(
            reorder_data.reorder_cancelled_quantity,
            0
          )
        ) AS total_cancelled_quantity,

        -- =====================================
        -- TOTAL SUPPLIED
        -- Original verified + Reorder verified
        -- =====================================

        (
          COALESCE(
            original_item.verified_supplied_quantity,
            0
          )
          +
          COALESCE(
            reorder_data.reorder_supplied_quantity,
            0
          )
        ) AS supplied_quantity,

        -- =====================================
        -- PENDING
        -- =====================================

        GREATEST(
          r.quantity
          -
          (
            COALESCE(
              original_item.verified_supplied_quantity,
              0
            )
            +
            COALESCE(
              reorder_data.reorder_supplied_quantity,
              0
            )
          )
          -
          (
            COALESCE(
              original_item.cancelled_quantity,
              0
            )
            +
            COALESCE(
              reorder_data.reorder_cancelled_quantity,
              0
            )
          ),
          0
        ) AS pending_quantity,

        -- =====================================
        -- FINAL STATUS
        -- =====================================

        CASE

          -- Fully completed
          WHEN
            GREATEST(
              r.quantity
              -
              (
                COALESCE(
                  original_item.verified_supplied_quantity,
                  0
                )
                +
                COALESCE(
                  reorder_data.reorder_supplied_quantity,
                  0
                )
              )
              -
              (
                COALESCE(
                  original_item.cancelled_quantity,
                  0
                )
                +
                COALESCE(
                  reorder_data.reorder_cancelled_quantity,
                  0
                )
              ),
              0
            ) = 0

            AND

            (
              COALESCE(
                original_item.verified_supplied_quantity,
                0
              )
              +
              COALESCE(
                reorder_data.reorder_supplied_quantity,
                0
              )
            ) > 0

          THEN 'COMPLETED'

          -- Fully cancelled
          WHEN
            (
              COALESCE(
                original_item.cancelled_quantity,
                0
              )
              +
              COALESCE(
                reorder_data.reorder_cancelled_quantity,
                0
              )
            ) >= r.quantity

          THEN 'CANCELLED'

          -- Reorder exists but quantity is still pending
          WHEN
            COALESCE(
              reorder_data.reorder_count,
              0
            ) > 0

            AND

            GREATEST(
              r.quantity
              -
              (
                COALESCE(
                  original_item.verified_supplied_quantity,
                  0
                )
                +
                COALESCE(
                  reorder_data.reorder_supplied_quantity,
                  0
                )
              )
              -
              (
                COALESCE(
                  original_item.cancelled_quantity,
                  0
                )
                +
                COALESCE(
                  reorder_data.reorder_cancelled_quantity,
                  0
                )
              ),
              0
            ) > 0

          THEN 'REORDER_PENDING'

          -- Original partially supplied
          WHEN
            COALESCE(
              original_item.verified_supplied_quantity,
              0
            ) > 0

          THEN 'PARTIAL'

          ELSE 'PENDING'

        END AS final_status,

        -- =====================================
        -- ORDER DETAILS
        -- orders table does NOT have order_number
        -- =====================================

        original_item.order_number,

        original_item.order_type,

        original_item.parent_order_id,

        original_item.order_status,

        original_item.resolution_status,

        -- =====================================
        -- ROOT ORDER
        -- =====================================

        original_item.root_order_id,

        original_item.root_order_number,

        -- =====================================
        -- REQUEST DATES
        -- =====================================

        TO_CHAR(
          r.cr_on,
          'YYYY-MM-DD HH24:MI'
        ) AS request_group,

        TO_CHAR(
          r.cr_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS cr_on,

        -- =====================================
        -- SWEET
        -- =====================================

        s.row_id AS sweet_id,

        s.sweet_name,

        r.request_unit AS unit,

        -- =====================================
        -- COUNTER
        -- =====================================

        c.row_id AS counter_id,

        c.counter_name,

        c.location,

        -- =====================================
        -- SHOP
        -- =====================================

        c.shop_id,

        -- =====================================
        -- REORDER ORDERS
        -- =====================================

        COALESCE(
          reorder_data.reorder_orders,
          '[]'::json
        ) AS reorder_orders,

        -- =====================================
        -- ORIGINAL CHALAN
        -- =====================================

        original_item.chalan_id,

        original_item.challan_created,

        original_item.challan_verified,

        original_item.challan_status,

        original_item.dispatch_date,

        -- =====================================
        -- ORDER DATES
        -- =====================================

        original_item.order_created_at,

        original_item.order_updated_at,

        -- =====================================
        -- REMAINING ACTION
        -- =====================================

        original_item.remaining_action,

        original_item.remaining_action_on

      FROM ${requestTable} r

      -- =====================================
      -- COUNTER
      -- =====================================

      LEFT JOIN ${counterTable} c
        ON c.row_id = r.counter_id

      -- =====================================
      -- SWEET
      -- =====================================

      LEFT JOIN ${sweetTable} s
        ON s.row_id = r.sweet_id

      -- =====================================
      -- ORIGINAL ORDER ITEM
      -- =====================================

      LEFT JOIN LATERAL (

        SELECT

          oi.row_id AS order_item_id,

          oi.order_id,

          oi.item_status,

          oi.reject_reason,

          COALESCE(
            oi.supplied_quantity,
            0
          ) AS raw_supplied_quantity,

          COALESCE(
            oi.cancelled_quantity,
            0
          ) AS cancelled_quantity,

          oi.remaining_action,

          oi.remaining_action_on,

          -- =====================================
          -- ORDER ID AS ORDER NUMBER
          -- Because orders.order_number does not exist
          -- =====================================

          o.row_id AS order_number,

          o.order_type,

          o.parent_order_id,

          o.order_status,

          o.resolution_status,

          o.cr_on AS order_created_at,

          o.up_on AS order_updated_at,

          -- =====================================
          -- ROOT ORDER ID
          -- =====================================

          CASE
            WHEN o.order_type = 'REORDER'
              THEN o.parent_order_id
            ELSE o.row_id
          END AS root_order_id,

          -- =====================================
          -- ROOT ORDER NUMBER
          -- =====================================

          CASE
            WHEN o.order_type = 'REORDER'
              THEN parent_order.row_id
            ELSE o.row_id
          END AS root_order_number,

          -- =====================================
          -- LATEST CHALAN
          -- =====================================

          latest_chalan.row_id AS chalan_id,

          CASE
            WHEN latest_chalan.row_id IS NOT NULL
              THEN TRUE
            ELSE FALSE
          END AS challan_created,

          COALESCE(
            latest_chalan.is_verified,
            FALSE
          ) AS challan_verified,

          CASE
            WHEN latest_chalan.row_id IS NULL
              THEN 'NOT_CREATED'

            WHEN latest_chalan.is_verified = TRUE
              THEN 'VERIFIED'

            ELSE 'PENDING'
          END AS challan_status,

          latest_chalan.dispatch_date,

          -- =====================================
          -- VERIFIED ORIGINAL SUPPLIED
          -- =====================================

          CASE
            WHEN latest_chalan.is_verified = TRUE
              THEN COALESCE(
                oi.supplied_quantity,
                0
              )
            ELSE 0
          END AS verified_supplied_quantity

        FROM ${orderItemTable} oi

        INNER JOIN ${orderTable} o
          ON o.row_id = oi.order_id

        -- =====================================
        -- PARENT ORDER
        -- =====================================

        LEFT JOIN ${orderTable} parent_order
          ON parent_order.row_id = o.parent_order_id

        -- =====================================
        -- LATEST CHALAN
        -- =====================================

        LEFT JOIN LATERAL (

          SELECT

            ch.row_id,

            ch.is_verified,

            ch.dispatch_date

          FROM ${chalanTable} ch

          WHERE ch.order_id = oi.order_id

          ORDER BY
            ch.dispatch_date DESC NULLS LAST,
            ch.row_id DESC

          LIMIT 1

        ) latest_chalan
          ON TRUE

        WHERE
          oi.request_id = r.row_id

          AND (
            o.order_type = 'NORMAL'
            OR o.order_type IS NULL
          )

        ORDER BY oi.cr_on ASC

        LIMIT 1

      ) original_item
        ON TRUE

      -- =====================================
      -- REORDER DATA
      -- =====================================

      LEFT JOIN LATERAL (

        SELECT

          -- =====================================
          -- REORDER REQUESTED
          -- order_items.quantity is TEXT
          -- =====================================

          COALESCE(
            SUM(
              COALESCE(
                child.quantity,
                '0'
              )::numeric
            ),
            0
          ) AS reorder_requested_quantity,

          -- =====================================
          -- REORDER COUNT
          -- =====================================

          COUNT(
            child.row_id
          ) AS reorder_count,

          -- =====================================
          -- VERIFIED REORDER SUPPLIED
          -- =====================================

          COALESCE(
            SUM(
              CASE
                WHEN child_chalan.is_verified = TRUE
                  THEN COALESCE(
                    child.supplied_quantity,
                    0
                  )
                ELSE 0
              END
            ),
            0
          ) AS reorder_supplied_quantity,

          -- =====================================
          -- REORDER CANCELLED
          -- =====================================

          COALESCE(
            SUM(
              COALESCE(
                child.cancelled_quantity,
                0
              )
            ),
            0
          ) AS reorder_cancelled_quantity,

          -- =====================================
          -- REORDER ORDERS
          -- =====================================

          COALESCE(

            JSON_AGG(

              JSON_BUILD_OBJECT(

                'order_id',
                child.order_id,

                -- orders.order_number does not exist
                'order_number',
                child_order.row_id,

                'order_type',
                child_order.order_type,

                'parent_order_id',
                child_order.parent_order_id,

                'order_status',
                child_order.order_status,

                'resolution_status',
                child_order.resolution_status,

                'requested_quantity',
                COALESCE(
                  child.quantity,
                  '0'
                )::numeric,

                'supplied_quantity',
                CASE
                  WHEN child_chalan.is_verified = TRUE
                    THEN COALESCE(
                      child.supplied_quantity,
                      0
                    )
                  ELSE 0
                END,

                'cancelled_quantity',
                COALESCE(
                  child.cancelled_quantity,
                  0
                ),

                'remaining_quantity',

                GREATEST(

                  COALESCE(
                    child.quantity,
                    '0'
                  )::numeric

                  -

                  CASE
                    WHEN child_chalan.is_verified = TRUE
                      THEN COALESCE(
                        child.supplied_quantity,
                        0
                      )
                    ELSE 0
                  END

                  -

                  COALESCE(
                    child.cancelled_quantity,
                    0
                  ),

                  0

                ),

                'item_status',
                child.item_status,

                'remaining_action',
                child.remaining_action,

                'chalan_id',
                child_chalan.row_id,

                'challan_status',

                CASE
                  WHEN child_chalan.row_id IS NULL
                    THEN 'NOT_CREATED'

                  WHEN child_chalan.is_verified = TRUE
                    THEN 'VERIFIED'

                  ELSE 'PENDING'
                END,

                'dispatch_date',
                child_chalan.dispatch_date,

                'created_at',
                child_order.cr_on

              )

              ORDER BY child_order.cr_on ASC

            ),

            '[]'::json

          ) AS reorder_orders

        FROM ${orderItemTable} child

        INNER JOIN ${orderTable} child_order
          ON child_order.row_id = child.order_id

        -- =====================================
        -- LATEST REORDER CHALAN
        -- =====================================

        LEFT JOIN LATERAL (

          SELECT

            ch.row_id,

            ch.is_verified,

            ch.dispatch_date

          FROM ${chalanTable} ch

          WHERE ch.order_id = child.order_id

          ORDER BY
            ch.dispatch_date DESC NULLS LAST,
            ch.row_id DESC

          LIMIT 1

        ) child_chalan
          ON TRUE

        WHERE

          child_order.order_type = 'REORDER'

          AND original_item.order_item_id IS NOT NULL

          AND child.parent_order_item_id =
              original_item.order_item_id

      ) reorder_data
        ON TRUE

      ${whereClause}

      ORDER BY r.cr_on DESC
    `);

    // =====================================
    // DATABASE DEBUG
    // =====================================

    console.log("getAllCounterRequestsByShop result:", result);

    const requests = result.data || [];

    // =====================================
    // REQUEST DEBUG
    // =====================================

    requests.forEach((item, index) => {
      console.log("\n==============================================");

      console.log(`SHOP REQUEST DEBUG #${index + 1}`);

      console.log("==============================================");

      console.log("Request ID             :", item.row_id);

      console.log("Requested Quantity     :", item.requested_quantity);

      console.log("Order ID               :", item.order_id);

      console.log("Order Number           :", item.order_number);

      console.log("Order Status           :", item.order_status);

      console.log("Chalan Verified        :", item.challan_verified);

      console.log("Original Verified Qty  :", item.verified_supplied_quantity);

      console.log("Reorder Requested Qty  :", item.reorder_requested_quantity);

      console.log("Reorder Supplied Qty   :", item.reorder_supplied_quantity);

      console.log("Reorder Count          :", item.reorder_count);

      console.log("Total Supplied Qty     :", item.supplied_quantity);

      console.log("Cancelled Qty          :", item.cancelled_quantity);

      console.log("Total Cancelled Qty    :", item.total_cancelled_quantity);

      console.log("Pending Qty            :", item.pending_quantity);

      console.log("Final Status            :", item.final_status);

      console.log(
        "Reorder Orders         :",
        JSON.stringify(item.reorder_orders, null, 2),
      );

      console.log("==============================================\n");
    });

    // =====================================
    // GROUP BY REQUEST TIME
    // =====================================

    const groupedRequests = {};

    requests.forEach((item) => {
      const groupKey = item.request_group;

      if (!groupedRequests[groupKey]) {
        groupedRequests[groupKey] = {
          request_group: groupKey,

          cr_on: groupKey,

          total_requests: 0,

          total_requested_quantity: 0,

          total_supplied_quantity: 0,

          total_pending_quantity: 0,

          requests: [],
        };
      }

      // =====================================
      // TOTAL REQUESTS
      // =====================================

      groupedRequests[groupKey].total_requests += 1;

      // =====================================
      // REQUESTED
      // =====================================

      groupedRequests[groupKey].total_requested_quantity += Number(
        item.requested_quantity || 0,
      );

      // =====================================
      // SUPPLIED
      // =====================================

      groupedRequests[groupKey].total_supplied_quantity += Number(
        item.supplied_quantity || 0,
      );

      // =====================================
      // PENDING
      // =====================================

      groupedRequests[groupKey].total_pending_quantity += Number(
        item.pending_quantity || 0,
      );

      // =====================================
      // REQUEST
      // =====================================

      groupedRequests[groupKey].requests.push(item);
    });

    // =====================================
    // OBJECT → ARRAY
    // =====================================

    const data = Object.values(groupedRequests);

    // =====================================
    // FINAL DEBUG
    // =====================================

    console.log("\n=================================================");

    console.log("FINAL SHOP COUNTER REQUEST RESPONSE");

    console.log("=================================================");

    console.log(JSON.stringify(data, null, 2));

    console.log("=================================================\n");

    // =====================================
    // RESPONSE
    // =====================================

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Shop counter requests fetched successfully",

      data,
    });
  } catch (error) {
    console.log("getAllCounterRequestsByShop error:", error);

    return libFunc.sendResponse(res, {
      status: 1,

      msg: "Something went wrong",

      error: error.message,
    });
  }
}

async function getProfile(req, res) {
  try {
    const user = req.data;
    console.log("req", req);

    const userTable = schema + ".users";
    const shopTable = schema + ".shops";
    const counterTable = schema + ".counters";
    const supplierTable = schema + ".suppliers";

    let profile = {};

    // 🔴 ================= ADMIN =================
    if (user.user_role === "ADMIN") {
      const admin = await db_query.customQuery(`
        SELECT row_id, name, email, phone, role,password, cr_on
        FROM ${userTable}
        WHERE row_id = '${user.userId}'
      `);

      profile = {
        role: "ADMIN",
        ...admin.data[0],
      };
    }

    // 🟠 ================= SHOP ADMIN =================
    if (user.user_role === "SHOP_ADMIN") {
      const data = await db_query.customQuery(`
        SELECT 
          u.row_id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.password,

          s.row_id AS shop_id,
          s.shop_name,
          s.address,
          s.city,
          s.state,
          s.pincode,
          s.owner_name,
          s.logo_url

        FROM ${userTable} u
        LEFT JOIN ${shopTable} s
          ON s.row_id = u.shop_id

        WHERE u.row_id = '${user.userId}'
      `);

      profile = {
        role: "SHOP_ADMIN",
        ...data.data[0],
      };
    }

    // 🟡 ================= COUNTER USER =================
    if (user.user_role === "COUNTER_USER") {
      const data = await db_query.customQuery(`
        SELECT 
          u.row_id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.password,

          c.row_id AS counter_id,
          c.counter_name,
          c.location,

          s.row_id AS shop_id,
          s.shop_name

        FROM ${userTable} u
        LEFT JOIN ${counterTable} c
          ON c.row_id = u.counter_id
        LEFT JOIN ${shopTable} s
          ON s.row_id = c.shop_id

        WHERE u.row_id = '${user.userId}'
      `);

      profile = {
        role: "COUNTER_USER",
        ...data.data[0],
      };
    }

    // 🟢 ================= SUPPLIER =================
    if (user.user_role === "SUPPLIER") {
      const data = await db_query.customQuery(`
        SELECT 
          u.row_id,
          u.name,
          u.email,
          u.phone,
          u.role,
          u.password,
          sp.address,

          sp.row_id AS supplier_id

        FROM ${userTable} u
        LEFT JOIN ${supplierTable} sp
          ON sp.row_id = u.supplier_id

        WHERE u.row_id = '${user.userId}'
      `);

      profile = {
        role: "SUPPLIER",
        ...data.data[0],
      };
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Profile fetched successfully",
      data: profile,
    });
  } catch (error) {
    console.log("getProfile error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function updateProfile(req, res) {
  console.log("req", req);
  try {
    const user = req.data;

    const userTable = schema + ".users";
    const shopTable = schema + ".shops";
    const supplierTable = schema + ".suppliers";
    const counterTable = schema + ".counters";

    const {
      name,
      email,
      phone,
      password,

      // shop fields
      shop_name,
      address,
      city,
      state,
      pincode,
      gst_number,
      logo_url,
      owner_name,

      counter_name,

      // supplier fields
      supplier_name,
    } = req.data || {};

    // 🔹 Common validation
    if (!name && !email && !phone && !shop_name && !supplier_name) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Nothing to update",
      });
    }

    // ================= 🔴 ADMIN =================
    if (user.user_role === "ADMIN") {
      await db_query.addData(
        userTable,
        {
          name,
          email,
          phone,
        },
        user.userId,
        "User",
      );
    }

    // ================= 🟠 SHOP ADMIN =================
    if (user.user_role === "SHOP_ADMIN") {
      // 🔹 Update user info
      await db_query.addData(
        userTable,
        {
          name,
          email,
          phone,
          password,
        },
        user.userId,
        "User",
      );

      // 🔹 Update shop info
      await db_query.addData(
        shopTable,
        {
          shop_name,
          address,
          city,
          state,
          pincode,
          email,
          gst_number,
          logo_url,
          owner_name,
        },
        user.shopId,
        "Shop",
      );
    }

    // ================= 🟡 COUNTER USER =================
    if (user.user_role === "COUNTER_USER") {
      await db_query.addData(
        userTable,
        {
          name,
          email,
          phone,
          password,
        },
        user.userId,
        "User",
      );

      await db_query.addData(
        counterTable,
        {
          counter_name,
        },
        user.counterId,
        "Counter",
      );
    }

    // ================= 🟢 SUPPLIER =================
    if (user.user_role === "SUPPLIER") {
      // 🔹 Update user info
      await db_query.addData(
        userTable,
        {
          name,
          email,
          phone,
          password,
        },
        user.userId,
        "User",
      );

      // 🔹 Update supplier info
      await db_query.addData(
        supplierTable,
        {
          supplier_name,
          address: address,
          email,
          phone,
          password,
        },
        user.supplierId,
        "Supplier",
      );
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Profile updated successfully",
    });
  } catch (error) {
    console.log("updateProfile error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function createNotification(data) {
  await db_query.customQuery(
    `
    INSERT INTO sms.notifications
    (row_id, user_id, title, message, type, reference_id)
    VALUES ('${libFunc.randomid()}','${data.user_id}','${data.title}','${data.message}','${data.type}','${data.reference_id}')
  `,
  );
}

async function getNotifications(req, res) {
  try {
    const table = schema + ".notifications";
    const user = req.data;

    const { page = 1, limit = 10, type, is_read } = req.data || {};

    // ==============================
    // ROLE VALIDATION
    // ==============================

    if (
      !["ADMIN", "SHOP_ADMIN", "COUNTER_USER", "SUPPLIER"].includes(
        user.user_role,
      )
    ) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // ==============================
    // USER ID FROM TOKEN
    // ==============================

    if (!user.userId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "User ID not found in token",
      });
    }

    const userId = user.userId.trim().replaceAll("'", "`");

    // ==============================
    // PAGINATION VALIDATION
    // ==============================

    const pageNumber = Math.max(Number(page) || 1, 1);

    const limitNumber = Math.min(Math.max(Number(limit) || 10, 1), 100);

    const offset = (pageNumber - 1) * limitNumber;

    // ==============================
    // BASE CONDITION
    // ==============================

    let conditions = [`user_id = '${userId}'`, `is_deleted = false`];

    // ==============================
    // TYPE FILTER
    // ==============================

    if (type) {
      const safeType = type.trim().replaceAll("'", "`");

      conditions.push(`type = '${safeType}'`);
    }

    // ==============================
    // READ FILTER
    // ==============================

    if (is_read !== undefined) {
      const readValue = is_read === true || is_read === "true";

      const unreadValue = is_read === false || is_read === "false";

      if (!readValue && !unreadValue) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Invalid is_read value",
        });
      }

      conditions.push(`is_read = ${readValue}`);
    }

    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    // ==============================
    // FETCH NOTIFICATIONS
    // ==============================

    const notifications = await db_query.customQuery(`
        SELECT
          row_id,
          title,
          message,
          type,
          reference_id,
          reference_type,
          priority,
          is_read,
          cr_on,
          up_on

        FROM ${table}

        ${whereClause}

        ORDER BY
          cr_on DESC

        LIMIT ${limitNumber}
        OFFSET ${offset}
      `);

    // ==============================
    // TOTAL COUNT
    // ==============================

    const countRes = await db_query.customQuery(`
        SELECT COUNT(*) AS total

        FROM ${table}

        ${whereClause}
      `);

    const total = Number(countRes.data?.[0]?.total || 0);

    // ==============================
    // UNREAD COUNT
    // ==============================

    const unreadRes = await db_query.customQuery(`
        SELECT COUNT(*) AS unread

        FROM ${table}

        WHERE user_id = '${userId}'
        AND is_read = false
        AND is_deleted = false
      `);

    const unread = Number(unreadRes.data?.[0]?.unread || 0);

    // ==============================
    // TOTAL PAGES
    // ==============================

    const totalPages = Math.ceil(total / limitNumber);

    // ==============================
    // SUCCESS
    // ==============================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Notifications fetched successfully",
      data: {
        notifications: notifications.data || [],

        total,

        unread,

        page: pageNumber,

        limit: limitNumber,

        total_pages: totalPages,
      },
    });
  } catch (error) {
    console.log("getNotifications error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function markNotificationRead(req, res) {
  try {
    const table = schema + ".notifications";

    const user = req.data;
    const { notification_id } = req.data || {};

    // ==============================
    // USER ID FROM TOKEN
    // ==============================

    if (!user.userId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "User ID not found in token",
      });
    }

    if (!notification_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "notification_id required",
      });
    }

    const notificationId = notification_id.trim().replaceAll("'", "`");

    const userId = user.userId.trim().replaceAll("'", "`");

    // ==============================
    // MARK AS READ
    // ==============================

    const result = await db_query.customQuery(`
      UPDATE ${table}

      SET
        is_read = true,
        up_on = now()

      WHERE row_id = '${notificationId}'
      AND user_id = '${userId}'
      AND is_deleted = false

      RETURNING row_id
    `);

    // ==============================
    // NOT FOUND / UNAUTHORIZED
    // ==============================

    if (!result.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Notification not found or unauthorized",
      });
    }

    // ==============================
    // SUCCESS
    // ==============================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Notification marked as read",
      data: {
        notification_id: notificationId,
        is_read: true,
      },
    });
  } catch (error) {
    console.log("markNotificationRead error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

function formatDateForPostgres(date) {
  if (!date) return null;
  const d = new Date(date);
  return d.toISOString().split("T")[0]; // returns 'YYYY-MM-DD'
}

async function runExpiryCheck() {
  console.log("🔄 Running expiry check manually...");

  try {
    const inventoryTable = "sms.inventory";
    const expiryTable = "sms.expiry_logs";
    const sweetTable = "sms.sweets";
    const userTable = "sms.users";

    // Step 1: Get expired items
    const expiredItems = await db_query.customQuery(`
  SELECT i.*, s.price
  FROM sms.inventory i
  LEFT JOIN sms.sweets s ON s.row_id = i.sweet_id
  WHERE i.expiry_date IS NOT NULL
    AND i.expiry_date <= CURRENT_DATE
    AND i.quantity::int > 0
`);

    if (!expiredItems.data?.length) {
      console.log("✅ No expired items");
      return;
    }

    // Step 2: Loop each item
    for (let item of expiredItems.data) {
      const loss = Number(item.quantity) * Number(item.price || 0);

      await db_query.addData(expiryTable, {
        row_id: libFunc.randomid(),
        counter_id: item.counter_id,
        sweet_id: item.sweet_id,
        inventory_id: item.row_id,
        quantity: item.quantity,
        expiry_date: formatDateForPostgres(item.expiry_date),
        loss_amount: loss,
        reason: "Expired stock",
      });

      await db_query.customQuery(`
        UPDATE ${inventoryTable}
        SET quantity = 0
        WHERE row_id = '${item.row_id}'
      `);

      const users = await db_query.customQuery(`
        SELECT row_id FROM ${userTable}
        WHERE counter_id = '${item.counter_id}'
      `);

      for (let u of users.data || []) {
        await createNotification({
          user_id: u.row_id,
          title: "Stock Expired",
          message: "Some items expired and removed from inventory",
          type: "EXPIRY",
          reference_id: item.sweet_id,
          priority: "HIGH",
        });
      }
    }

    console.log("✅ Expiry check completed");
  } catch (err) {
    console.error("❌ Expiry check error:", err);
  }
}

// // daily 8 o clock
// cron.schedule(
//   "00 08 * * *",
//   () => {
//     console.log("🕒 Running daily expiry check via cron...");
//     runExpiryCheck();
//   },
//   {
//     timezone: "Asia/Kolkata",
//   },
// );

cron.schedule(
  "00 08 * * *",
  () => {
    console.log("=================================");
    console.log("🕒 CRON TRIGGERED");
    console.log("Server time:", new Date().toISOString());
    console.log(
      "India time:",
      new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      }),
    );
    console.log("=================================");

    runExpiryCheck();
  },
  {
    timezone: "Asia/Kolkata",
  },
);

// Fetch Expiry Logs

async function fetchExpiryLogs(req, res) {
  try {
    const user = req.data;

    const { sweet_id, start_date, end_date, counter_id, shop_id } =
      req.data || {};

    const expiryTable = schema + ".expiry_logs";
    const sweetTable = schema + ".sweets";
    const counterTable = schema + ".counters";
    const shopTable = schema + ".shops";

    // ==============================
    // ROLE VALIDATION
    // ==============================

    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    let conditions = [];

    // ==============================
    // SHOP ADMIN
    // ==============================

    if (user.user_role === "SHOP_ADMIN") {
      if (!user.shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      // If counter_id is provided,
      // make sure it belongs to this shop.
      if (counter_id) {
        conditions.push(
          `e.counter_id = '${counter_id.trim().replaceAll("'", "`")}'`,
        );
      }

      conditions.push(`c.shop_id = '${user.shopId}'`);
    }

    // ==============================
    // COUNTER USER
    // ==============================

    if (user.user_role === "COUNTER_USER") {
      if (!user.counterId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Counter ID missing in user token",
        });
      }

      conditions.push(
        `e.counter_id = '${user.counterId.trim().replaceAll("'", "`")}'`,
      );
    }

    // ==============================
    // ADMIN
    // ==============================

    if (user.user_role === "ADMIN") {
      if (shop_id) {
        conditions.push(`c.shop_id = '${shop_id.trim().replaceAll("'", "`")}'`);
      }

      if (counter_id) {
        conditions.push(
          `e.counter_id = '${counter_id.trim().replaceAll("'", "`")}'`,
        );
      }
    }

    // ==============================
    // SWEET FILTER
    // ==============================

    if (sweet_id) {
      conditions.push(`e.sweet_id = '${sweet_id.trim().replaceAll("'", "`")}'`);
    }

    // ==============================
    // DATE FILTER
    // ==============================

    if (start_date) {
      conditions.push(
        `e.expiry_date >= '${start_date.trim().replaceAll("'", "`")}'`,
      );
    }

    if (end_date) {
      conditions.push(
        `e.expiry_date <= '${end_date.trim().replaceAll("'", "`")}'`,
      );
    }

    // ==============================
    // WHERE
    // ==============================

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // ==============================
    // QUERY
    // ==============================

    const query = `
      SELECT

        e.row_id AS expiry_log_id,
        e.id AS expiry_serial_id,

        e.counter_id,
        c.counter_name,
        c.location,

        c.shop_id,
        sh.shop_name,

        e.sweet_id,
        s.sweet_name,
        s.unit,

        e.inventory_id,
        e.quantity,
        e.expiry_date,

        e.loss_amount,
        e.reason,

        e.cr_on,
        e.up_on

      FROM ${expiryTable} e

      LEFT JOIN ${sweetTable} s
        ON s.row_id = e.sweet_id

      LEFT JOIN ${counterTable} c
        ON c.row_id = e.counter_id

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = c.shop_id

      ${whereClause}

      ORDER BY
        e.expiry_date DESC,
        e.cr_on DESC
    `;

    console.log("fetchExpiryLogs query:", query);

    const result = await db_query.customQuery(query);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Expiry logs fetched successfully",
      data: result.data || [],
    });
  } catch (error) {
    console.error("fetchExpiryLogs error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong while fetching expiry logs",
      error: error.message,
    });
  }
}

async function fetchDepartmentsByShop(req, res) {
  try {
    const { shop_id } = req.data || {};
    const user = req.data;
    const table = "sms.departments";

    // Role-based access
    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, { status: 1, msg: "Access denied" });
    }

    let conditions = [];

    // ADMIN can filter by shop_id
    if (user.user_role === "ADMIN") {
      if (shop_id) conditions.push(`shop_id = '${shop_id}'`);
    } else {
      // SHOP_ADMIN / COUNTER_USER -> only their shop
      conditions.push(`shop_id = '${user.shop_id}'`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const query = `
      SELECT row_id, department_name, description
      FROM ${table}
      ${whereClause}
      ORDER BY department_name ASC
    `;

    const result = await db_query.customQuery(query);
    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Departments fetched successfully",
      data: result.data || [],
    });
  } catch (err) {
    console.error("fetchDepartmentsByShop error:", err);
    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Error fetching departments",
      error: err.message,
    });
  }
}

async function fetchCountersAndCategoriesByShop(req, res) {
  try {
    const { shop_id } = req.data || {};
    const user = req.data;

    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, { status: 1, msg: "Access denied" });
    }

    // Determine shop_id
    let finalShopId = shop_id || user.shop_id;
    if (!finalShopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID is required",
      });
    }

    // Fetch counters
    const counterQuery = `
      SELECT row_id, counter_name, location
      FROM sms.counters
      WHERE shop_id = '${finalShopId}'
      ORDER BY counter_name ASC
    `;
    const countersResult = await db_query.customQuery(counterQuery);

    // Fetch categories
    const categoryQuery = `
      SELECT row_id, category_name, department_id
      FROM sms.categories
      WHERE shop_id = '${finalShopId}'
      ORDER BY category_name ASC
    `;
    const categoriesResult = await db_query.customQuery(categoryQuery);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Counters and categories fetched successfully",
      data: {
        counters: countersResult.data || [],
        categories: categoriesResult.data || [],
      },
    });
  } catch (err) {
    console.error("fetchCountersAndCategoriesByShop error:", err);
    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Error fetching counters and categories",
      error: err.message,
    });
  }
}

async function updateOrderStatusBasedOnItems(order_id) {
  try {
    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";

    const safeOrderId = order_id.trim().replaceAll("'", "`");

    // =====================================================
    // FETCH ORDER ITEMS
    // =====================================================

    const itemsRes = await db_query.customQuery(`
      SELECT
        row_id,
        item_status
      FROM ${itemTable}
      WHERE order_id = '${safeOrderId}'
    `);

    const items = itemsRes.data || [];

    if (!items.length) {
      console.log(`No order items found for order ${order_id}`);
      return;
    }

    // =====================================================
    // STATUS COUNTERS
    // =====================================================

    let accepted = 0;
    let partial = 0;
    let rejected = 0;
    let pending = 0;

    for (const item of items) {
      const status = item.item_status || "PENDING";

      switch (status) {
        case "ACCEPTED":
          accepted++;
          break;

        case "PARTIAL":
          partial++;
          break;

        case "REJECTED":
          rejected++;
          break;

        case "PENDING":
        default:
          pending++;
          break;
      }
    }

    const total = items.length;

    // =====================================================
    // DETERMINE ORDER STATUS
    // =====================================================

    let finalStatus = "PENDING";

    // ---------------------------------------------
    // ALL ITEMS ACCEPTED
    // ---------------------------------------------

    if (accepted === total) {
      finalStatus = "ACCEPTED";
    }

    // ---------------------------------------------
    // ALL ITEMS REJECTED
    // ---------------------------------------------
    else if (rejected === total) {
      finalStatus = "REJECTED";
    }

    // ---------------------------------------------
    // ANY ITEM STILL PENDING
    // ---------------------------------------------
    //
    // If supplier has not processed all items,
    // order should remain PENDING unless there is
    // already a processed/mixed state.
    //
    else if (pending === total) {
      finalStatus = "PENDING";
    }

    // ---------------------------------------------
    // PARTIAL / MIXED PROCESSING
    // ---------------------------------------------
    //
    // Examples:
    //
    // ACCEPTED + REJECTED
    // ACCEPTED + PARTIAL
    // PARTIAL + REJECTED
    // ACCEPTED + PARTIAL + REJECTED
    // ACCEPTED + PENDING
    // PARTIAL + PENDING
    //
    else {
      finalStatus = "PARTIAL";
    }

    // =====================================================
    // UPDATE ORDER
    // =====================================================

    await db_query.addData(
      orderTable,
      {
        order_status: finalStatus,
      },
      order_id,
      "Order",
    );

    console.log(`Order ${order_id} status updated to ${finalStatus}`);
  } catch (err) {
    console.error("updateOrderStatusBasedOnItems error:", err);

    throw err;
  }
}

async function updateOrderItemsBySupplier(req, res) {
  try {
    const { order_id, items } = req.data || {};

    const user = req.data;

    const orderTable = schema + ".orders";
    const orderItemTable = schema + ".order_items";
    const sweetTable = schema + ".sweets";

    console.log("updateOrderItemsBySupplier:", req.data);

    // =====================================================
    // ROLE VALIDATION
    // =====================================================

    if (!user || user.user_role !== "SUPPLIER") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only supplier allowed",
      });
    }

    // =====================================================
    // BASIC VALIDATION
    // =====================================================

    if (!order_id || !Array.isArray(items) || items.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order and items required",
      });
    }

    if (!user.supplierId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Supplier ID not found in token",
      });
    }

    const orderId = order_id.trim().replaceAll("'", "`");

    // =====================================================
    // CHECK ORDER
    // =====================================================

    const orderCheck = await db_query.customQuery(`
      SELECT
        row_id,
        shop_id,
        supplier_id,
        order_status,
        order_type,
        parent_order_id,
        resolution_status
      FROM ${orderTable}
      WHERE row_id = '${orderId}'
      LIMIT 1
    `);

    if (!orderCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order",
      });
    }

    const order = orderCheck.data[0];

    // =====================================================
    // SUPPLIER OWNERSHIP
    // =====================================================

    if (order.supplier_id !== user.supplierId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unauthorized order",
      });
    }

    // =====================================================
    // ORDER STATUS CHECK
    // =====================================================

    if (!["PENDING", "ACCEPTED", "PARTIAL"].includes(order.order_status)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: `Items cannot be updated when order status is ${order.order_status}`,
      });
    }

    // =====================================================
    // RESOLUTION CHECK
    // =====================================================

    if (order.resolution_status === "RESOLVED") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order is already resolved",
      });
    }

    // =====================================================
    // TRANSACTION
    // =====================================================

    await connect_db.query("BEGIN");

    try {
      // ===================================================
      // DUPLICATE ITEM CHECK
      // ===================================================

      const itemIds = items.map((item) => item.order_item_id).filter(Boolean);

      const uniqueItemIds = [...new Set(itemIds)];

      if (uniqueItemIds.length !== itemIds.length) {
        await connect_db.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Duplicate order item found",
        });
      }

      // ===================================================
      // PROCESS ITEMS
      // ===================================================

      for (const item of items) {
        const {
          order_item_id,
          supplied_quantity = 0,
          status,
          // reason = "",
        } = item;

        // ===============================================
        // ITEM STATUS VALIDATION
        // ===============================================

        if (!["ACCEPTED", "PARTIAL", "REJECTED"].includes(status)) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "Invalid item status. Use ACCEPTED, PARTIAL or REJECTED",
          });
        }

        // ===============================================
        // ORDER ITEM ID
        // ===============================================

        if (!order_item_id) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "order_item_id is required for every item",
          });
        }

        const orderItemId = order_item_id.trim().replaceAll("'", "`");

        // ===============================================
        // SUPPLIED QUANTITY
        // ===============================================

        const suppliedQty = Number(supplied_quantity);

        if (!Number.isFinite(suppliedQty) || suppliedQty < 0) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "Invalid supplied quantity",
          });
        }

        // ===============================================
        // CHECK ORDER ITEM
        // ===============================================

        const itemCheck = await db_query.customQuery(`
          SELECT
            oi.row_id,
            oi.order_id,
            oi.quantity,
            oi.supplied_quantity,
            oi.cancelled_quantity,
            oi.item_status,
            oi.parent_order_item_id,
            oi.order_unit,
            s.unit,
            s.bulk_unit,
            s.bulk_conversion
          FROM ${orderItemTable} oi
          LEFT JOIN ${sweetTable} s
            ON s.row_id = oi.sweet_id
          WHERE oi.row_id = '${orderItemId}'
          AND oi.order_id = '${orderId}'
          LIMIT 1
        `);

        if (!itemCheck.data?.length) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: `Invalid order item: ${order_item_id}`,
          });
        }

        const orderItem = itemCheck.data[0];

        // ===============================================
        // REQUESTED QUANTITY
        // ===============================================

        const requestedQty = Number(orderItem.quantity || 0);

        // ===============================================
        // CANCELLED QUANTITY
        // ===============================================

        const cancelledQty = Number(orderItem.cancelled_quantity || 0);

        // ===============================================
        // SUPPLIED QUANTITY CANNOT EXCEED REQUEST
        // ===============================================

        if (suppliedQty > requestedQty) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: `Supplied quantity cannot exceed requested quantity for item ${order_item_id}`,
          });
        }

        // ===============================================
        // CANCELLED ITEM CANNOT BE SUPPLIED
        // ===============================================

        if (cancelledQty > 0 && status !== "REJECTED") {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "Cancelled item cannot be supplied",
          });
        }

        // ===============================================
        // REJECTED
        // ===============================================

        if (status === "REJECTED" && suppliedQty > 0) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: "Rejected item cannot have supplied quantity",
          });
        }

        // ===============================================
        // REJECT REASON
        // ===============================================

        // if (status === "REJECTED" && !String(reason).trim()) {
        //   await connect_db.query("ROLLBACK");

        //   return libFunc.sendResponse(res, {
        //     status: 1,
        //     msg: "Reject reason is required for rejected item",
        //   });
        // }

        // ===============================================
        // ACCEPTED = FULL SUPPLY
        // ===============================================

        if (status === "ACCEPTED" && suppliedQty !== requestedQty) {
          await connect_db.query("ROLLBACK");

          return libFunc.sendResponse(res, {
            status: 1,
            msg: `Accepted item must have full supplied quantity (${requestedQty})`,
          });
        }

        // ===============================================
        // PARTIAL
        // ===============================================

        if (status === "PARTIAL") {
          if (suppliedQty <= 0) {
            await connect_db.query("ROLLBACK");

            return libFunc.sendResponse(res, {
              status: 1,
              msg: "Partial item must have supplied quantity greater than 0",
            });
          }

          if (suppliedQty >= requestedQty) {
            await connect_db.query("ROLLBACK");

            return libFunc.sendResponse(res, {
              status: 1,
              msg: "Partial supplied quantity must be less than requested quantity",
            });
          }
        }

        // ===============================================
        // CALCULATE BASIC QUANTITY
        // ===============================================

        const orderUnit = String(orderItem.order_unit || "")
          .trim()
          .toUpperCase();

        const bulkConversion = Number(orderItem.bulk_conversion || 0);

        let suppliedBasicQuantity = suppliedQty;

        if (
          orderUnit &&
          orderItem.bulk_unit &&
          String(orderItem.bulk_unit).trim().toUpperCase() === orderUnit &&
          bulkConversion > 0
        ) {
          suppliedBasicQuantity = suppliedQty * bulkConversion;
        }

        // ===============================================
        // SAFE REASON
        // ===============================================

        // const safeReason = String(reason || "")
        //   .trim()
        //   .replaceAll("'", "`");

        // ===============================================
        // UPDATE ORDER ITEM
        // ===============================================

        await db_query.customQuery(`
          UPDATE ${orderItemTable}
          SET
            item_status = '${status}',
            supplied_quantity = ${suppliedQty},
            basic_quantity = ${suppliedBasicQuantity},
            up_on = NOW()
          WHERE row_id = '${orderItemId}'
          AND order_id = '${orderId}'
        `);
      }

      // ===================================================
      // UPDATE CURRENT ORDER STATUS
      // ===================================================

      await updateOrderStatusBasedOnItems(orderId);

      // ===================================================
      // UPDATE ROOT ORDER RESOLUTION
      // ===================================================

      let rootOrderId = orderId;

      if (order.order_type === "REORDER" && order.parent_order_id) {
        rootOrderId = order.parent_order_id;
      }

      await updateOrderResolution(rootOrderId);

      // ===================================================
      // COMMIT
      // ===================================================

      await connect_db.query("COMMIT");

      // ===================================================
      // RESPONSE
      // ===================================================

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Order items updated successfully",
        data: {
          order_id: orderId,
          order_type: order.order_type || "NORMAL",
          root_order_id: rootOrderId,
        },
      });
    } catch (transactionError) {
      try {
        await connect_db.query("ROLLBACK");
      } catch (rollbackError) {
        console.log("Rollback error:", rollbackError);
      }

      throw transactionError;
    }
  } catch (error) {
    console.log("updateOrderItemsBySupplier error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// {
//   "order_id": "ORD123456",
//   "items": [
//     {
//       "sweet_id": "SWT001",
//       "status": "ACCEPTED",
//       "supplied_quantity": 10
//     },
//     {
//       "sweet_id": "SWT002",
//       "status": "ACCEPTED",
//       "supplied_quantity": 5
//     },
//     {
//       "sweet_id": "SWT003",
//       "status": "REJECTED",
//       "supplied_quantity": 0,
//       "reason": "Out of stock"
//     }
//   ]
// }

async function updateInventory(
  client,
  counter_id,
  sweet_id,
  qty,
  type,
  ref_id,
) {
  // Check if inventory exists
  const check = await client.query(
    `SELECT * FROM sms.inventory 
     WHERE counter_id=$1 AND sweet_id=$2`,
    [counter_id, sweet_id],
  );

  if (check.rows.length > 0) {
    if (type === "IN") {
      await client.query(
        `UPDATE sms.inventory 
         SET quantity = quantity::NUMERIC + $1 
         WHERE counter_id=$2 AND sweet_id=$3`,
        [qty, counter_id, sweet_id],
      );
    } else {
      await client.query(
        `UPDATE sms.inventory 
         SET quantity = quantity::NUMERIC - $1 
         WHERE counter_id=$2 AND sweet_id=$3`,
        [qty, counter_id, sweet_id],
      );
    }
  } else {
    await client.query(
      `INSERT INTO sms.inventory 
       (row_id, counter_id, sweet_id, quantity) 
       VALUES ($1,$2,$3,$4)`,
      [Date.now().toString(), counter_id, sweet_id, qty],
    );
  }

  // Insert stock transaction
  await client.query(
    `INSERT INTO sms.stock_transactions 
    (row_id, counter_id, sweet_id, transaction_type, quantity, reference_id) 
    VALUES ($1,$2,$3,$4,$5,$6)`,
    [Date.now().toString(), counter_id, sweet_id, type, qty, ref_id],
  );
}

async function createChalan(req, res) {
  const client = connect_db;

  try {
    const chalanTable = schema + ".chalans";
    const orderTable = schema + ".orders";
    const userTable = schema + ".users";

    const { order_id, dispatch_date, transport_details = "" } = req.data || {};

    const user = req.data;

    // =====================================================
    // ROLE VALIDATION
    // =====================================================

    if (!user || user.user_role !== "SUPPLIER") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only supplier allowed",
      });
    }

    if (!user.supplierId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Supplier ID not found in token",
      });
    }

    // =====================================================
    // BASIC VALIDATION
    // =====================================================

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
      });
    }

    const orderId = order_id.trim().replaceAll("'", "`");

    // =====================================================
    // GET ORDER
    // =====================================================

    const orderData = await db_query.customQuery(`
        SELECT
          row_id,
          supplier_id,
          shop_id,
          order_status,
          order_type,
          parent_order_id,
          resolution_status
        FROM ${orderTable}
        WHERE row_id = '${orderId}'
        LIMIT 1
      `);

    if (!orderData.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order",
      });
    }

    const order = orderData.data[0];

    // =====================================================
    // SUPPLIER OWNERSHIP
    // =====================================================

    if (order.supplier_id !== user.supplierId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unauthorized order",
      });
    }

    // =====================================================
    // RESOLUTION CHECK
    // =====================================================

    // if (order.resolution_status === "RESOLVED") {
    //   return libFunc.sendResponse(res, {
    //     status: 1,
    //     msg: "Order is already resolved",
    //   });
    // }

    // =====================================================
    // ORDER STATUS
    // =====================================================

    if (!["ACCEPTED", "PARTIAL"].includes(order.order_status)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: `Chalan cannot be created when order status is ${order.order_status}`,
      });
    }

    // =====================================================
    // CHECK EXISTING CHALAN
    // =====================================================
    //
    // This is per ORDER.
    //
    // NORMAL order:
    //   normal order can have one challan
    //
    // REORDER order:
    //   reorder child order can have its own challan
    //
    // Therefore we check order_id, NOT parent_order_id.
    // =====================================================

    const existingChalan = await db_query.customQuery(`
        SELECT
          row_id,
          is_verified
        FROM ${chalanTable}
        WHERE order_id = '${orderId}'
        AND supplier_id = '${user.supplierId}'
        LIMIT 1
      `);

    if (existingChalan.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Chalan already created for this order",
        data: {
          chalan_id: existingChalan.data[0].row_id,
          is_verified: existingChalan.data[0].is_verified,
        },
      });
    }

    // =====================================================
    // CHECK ORDER ITEMS
    // =====================================================
    //
    // At least one item must have supplied quantity > 0.
    //
    // Rejected-only order should not generate challan.
    // =====================================================

    const itemCheck = await db_query.customQuery(`
        SELECT
          row_id,
          item_status,
          quantity,
          supplied_quantity
        FROM ${schema}.order_items
        WHERE order_id = '${orderId}'
        AND COALESCE(
          supplied_quantity,
          0
        )::numeric > 0
      `);

    if (!itemCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Chalan cannot be created because no quantity is available for dispatch",
      });
    }

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================

    await client.query("BEGIN");

    // =====================================================
    // GENERATE CHALAN ID
    // =====================================================

    const chalanRowId = libFunc.randomid();

    // =====================================================
    // GENERATE VERIFICATION OTP
    // =====================================================

    const verification_code = Math.floor(
      100000 + Math.random() * 900000,
    ).toString();

    // =====================================================
    // CREATE CHALAN
    // =====================================================

    await db_query.addData(
      chalanTable,
      {
        row_id: chalanRowId,
        order_id: orderId,
        supplier_id: user.supplierId,
        dispatch_date: dispatch_date || null,
        transport_details: String(transport_details || "")
          .trim()
          .replaceAll("'", "`"),
        verification_code,
        is_verified: false,
      },
      null,
      "Chalan",
    );

    // =====================================================
    // UPDATE ORDER STATUS
    // =====================================================

    await db_query.addData(
      orderTable,
      {
        order_status: "DISPATCHED",
      },
      orderId,
      "Order",
    );

    // =====================================================
    // COMMIT
    // =====================================================

    await client.query("COMMIT");

    // =====================================================
    // NOTIFICATION → SHOP ADMIN
    // =====================================================

    const shopAdmins = await db_query.customQuery(`
        SELECT
          row_id
        FROM ${userTable}
        WHERE role = 'SHOP_ADMIN'
        AND shop_id = '${order.shop_id}'
      `);

    if (shopAdmins.data?.length) {
      for (const admin of shopAdmins.data) {
        await createNotification({
          user_id: admin.row_id,
          title:
            order.order_type === "REORDER"
              ? "Reorder Dispatched"
              : "Order Dispatched",

          message:
            order.order_type === "REORDER"
              ? `Reorder dispatched successfully. Verification OTP: ${verification_code}`
              : `Order dispatched successfully. Verification OTP: ${verification_code}`,

          type: "CHALLAN",
          reference_id: chalanRowId,
        });
      }
    }

    // =====================================================
    // RESPONSE
    // =====================================================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Chalan created successfully. Waiting for verification.",

      data: {
        chalan_id: chalanRowId,
        order_id: orderId,

        order_type: order.order_type || "NORMAL",

        parent_order_id: order.parent_order_id || null,

        verification_required: true,

        otp: verification_code,
      },
    });
  } catch (error) {
    // =====================================================
    // ROLLBACK
    // =====================================================

    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.log("Rollback error:", rollbackError);
    }

    console.log("createChalan error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function verifyChalan(req, res) {
  const client = connect_db;

  try {
    const user = req.data;

    const { chalan_id, otp } = req.data || {};

    // =====================================================
    // 1. ROLE VALIDATION
    // =====================================================

    if (!user || user.user_role !== "SHOP_ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only shop admin can verify chalan",
      });
    }

    if (!user.shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID not found in token",
      });
    }

    if (!chalan_id || !otp) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Chalan ID and OTP required",
      });
    }

    const chalanId = chalan_id.trim().replaceAll("'", "`");

    const enteredOtp = otp.toString().trim();

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================

    await client.query("BEGIN");

    // =====================================================
    // 2. GET CHALAN + ORDER
    // =====================================================

    const chalanRes = await client.query(`
      SELECT
        ch.row_id AS chalan_id,
        ch.order_id,
        ch.supplier_id,
        ch.dispatch_date,
        ch.verification_code,
        ch.is_verified,

        o.shop_id,
        o.order_status,
        o.order_type,
        o.parent_order_id,
        o.resolution_status

      FROM ${schema}.chalans ch

      INNER JOIN ${schema}.orders o
        ON o.row_id = ch.order_id

      WHERE ch.row_id = '${chalanId}'
      AND o.shop_id = '${user.shopId}'

      FOR UPDATE
    `);

    if (chalanRes.rows.length === 0) {
      await client.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid chalan or unauthorized shop",
      });
    }

    const chalan = chalanRes.rows[0];

    // =====================================================
    // 3. ALREADY VERIFIED
    // =====================================================

    if (chalan.is_verified) {
      await client.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Chalan already verified",
      });
    }

    // =====================================================
    // 4. OTP VERIFY
    // =====================================================

    if (chalan.verification_code !== enteredOtp) {
      await client.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid OTP",
      });
    }

    // =====================================================
    // 5. ORDER STATUS VALIDATION
    // =====================================================

    if (!["DISPATCHED", "ACCEPTED", "PARTIAL"].includes(chalan.order_status)) {
      await client.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: `Chalan cannot be verified when order status is ${chalan.order_status}`,
      });
    }

    // =====================================================
    // 6. GET ORDER ITEMS
    // =====================================================

    const itemsRes = await client.query(`
      SELECT
        oi.row_id AS order_item_id,
        oi.request_id,

        oi.sweet_id,
        oi.counter_id,
        oi.basic_quantity,

        oi.quantity AS ordered_quantity,

        COALESCE(
          oi.supplied_quantity,
          0
        )::numeric AS supplied_quantity,

        oi.item_status,

        s.sweet_name,
        s.unit,
        s.bulk_unit,
        s.bulk_conversion,
        s.shelf_life_days

      FROM ${schema}.order_items oi

      LEFT JOIN ${schema}.sweets s
        ON s.row_id = oi.sweet_id

      WHERE oi.order_id = '${chalan.order_id}'

      AND COALESCE(
        oi.supplied_quantity,
        0
      )::numeric > 0
    `);

    const items = itemsRes.rows;

    if (items.length === 0) {
      await client.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "No supplied items found for this order",
      });
    }

    // =====================================================
    // 7. PROCESS INVENTORY
    // =====================================================

    const inventoryItems = [];

    for (const item of items) {
      const sweetId = item.sweet_id;
      const counterId = item.counter_id;

      const qty = Number(item.supplied_quantity || 0);
      const basic_quantity = Number(item.basic_quantity || 0);

      // Sweet master unit
      const baseUnit = item.unit || "KG";

      // Chalan supplied quantity is maintained
      // internally as basic quantity
      const basicQty = qty;
      const basic_qty = basic_quantity;

      // ================================================
      // COUNTER VALIDATION
      // ================================================

      if (!counterId) {
        await client.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Counter not found for sweet ${item.sweet_name}`,
        });
      }

      if (qty <= 0) {
        continue;
      }

      // ================================================
      // EXPIRY DATE
      // ================================================

      const shelfLife = Number(item.shelf_life_days || 0);

      const dispatchDate = chalan.dispatch_date
        ? new Date(chalan.dispatch_date)
        : new Date();

      if (Number.isNaN(dispatchDate.getTime())) {
        await client.query("ROLLBACK");

        return libFunc.sendResponse(res, {
          status: 1,
          msg: `Invalid dispatch date for chalan ${chalanId}`,
        });
      }

      dispatchDate.setDate(dispatchDate.getDate() + shelfLife);

      const expiryDate = dispatchDate.toISOString().split("T")[0];

      // ================================================
      // INVENTORY UPSERT
      // ================================================

      await client.query(`
        INSERT INTO ${schema}.inventory
        (
          row_id,
          counter_id,
          sweet_id,
          quantity,
          unit,
          basic_quantity,
          expiry_date
        )
        VALUES
        (
          '${libFunc.randomid()}',
          '${counterId}',
          '${sweetId}',
          ${qty},
          '${baseUnit}',
          ${basic_qty},
          '${expiryDate}'
        )

        ON CONFLICT (
          counter_id,
          sweet_id
        )

        DO UPDATE SET

          quantity =
            COALESCE(
              ${schema}.inventory.quantity::numeric,
              0
            )
            +
            EXCLUDED.quantity::numeric,

          unit =
            EXCLUDED.unit,

          basic_quantity =
            COALESCE(
              ${schema}.inventory.basic_quantity,
              0
            )
            +
            EXCLUDED.basic_quantity,

          expiry_date =
            EXCLUDED.expiry_date,

          up_on = NOW()
      `);

      // ================================================
      // STOCK TRANSACTION
      // ================================================

      await client.query(`
        INSERT INTO ${schema}.stock_transactions
        (
          row_id,
          counter_id,
          sweet_id,
          transaction_type,
          quantity,
          unit,
          basic_quantity,
          reference_id,
          notes
        )
        VALUES
        (
          '${libFunc.randomid()}',
          '${counterId}',
          '${sweetId}',
          'IN',
          ${qty},
          '${baseUnit}',
          ${basic_qty},
          '${chalanId}',
          'Chalan verified - stock received'
        )
      `);

      inventoryItems.push({
        order_item_id: item.order_item_id,

        sweet_id: sweetId,

        sweet_name: item.sweet_name,

        counter_id: counterId,

        quantity: qty,

        expiry_date: expiryDate,
      });
    }

    // =====================================================
    // 8. MARK CHALAN VERIFIED
    // =====================================================

    await client.query(`
      UPDATE ${schema}.chalans
      SET
        is_verified = TRUE,
        up_on = NOW()
      WHERE row_id = '${chalanId}'
    `);

    // =====================================================
    // 9. CURRENT ORDER → DELIVERED
    // =====================================================

    await client.query(`
      UPDATE ${schema}.orders
      SET
        order_status = 'DELIVERED',
        up_on = NOW()
      WHERE row_id = '${chalan.order_id}'
    `);

    // =====================================================
    // 10. UPDATE ROOT ORDER RESOLUTION
    // =====================================================
    //
    // NORMAL:
    //   rootOrderId = current order
    //
    // REORDER:
    //   rootOrderId = parent_order_id
    //
    // This recalculates:
    //
    // requested
    // - root supplied
    // - all reorder supplied
    // - cancelled
    //
    // and sets OPEN / RESOLVED.
    // =====================================================

    let rootOrderId = chalan.order_id;

    if (chalan.order_type === "REORDER" && chalan.parent_order_id) {
      rootOrderId = chalan.parent_order_id;
    }

    await updateOrderResolution(rootOrderId);

    // =====================================================
    // 11. COMMIT
    // =====================================================

    await client.query("COMMIT");

    // =====================================================
    // 12. RESPONSE
    // =====================================================

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Chalan verified & inventory updated successfully",

      data: {
        chalan_id: chalanId,

        order_id: chalan.order_id,

        order_type: chalan.order_type || "NORMAL",

        parent_order_id: chalan.parent_order_id || null,

        root_order_id: rootOrderId,

        order_status: "DELIVERED",

        resolution_status:
          chalan.order_type === "REORDER" ? "UPDATED_ON_ROOT_ORDER" : "UPDATED",

        inventory_items: inventoryItems,
      },
    });
  } catch (error) {
    // =====================================================
    // ROLLBACK
    // =====================================================

    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.log("Rollback error:", rollbackError);
    }

    console.log("verifyChalan error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// Supplier → Create Chalan
//          ↓
// OTP Generated
//          ↓
// Shop Admin Enter OTP
//          ↓
// verifyChalan API
//          ↓
// Inventory Update
//          ↓
// Stock History Save

// async function getShopChalanWithOTP(req, res) {
//   try {
//     const user = req.data;
//     console.log("req", req);

//     // if (user.user_role !== "SHOP_ADMIN") {
//     //   return libFunc.sendResponse(res, {
//     //     status: 1,
//     //     msg: "Only shop admin allowed",
//     //   });
//     // }

//     const shop_id = user.shopId;

//     // 📦 Fetch chalan + order + supplier
//     const data = await db_query.customQuery(`
//       SELECT
//         c.row_id AS chalan_id,
//         c.order_id,
//         c.dispatch_date,
//         c.transport_details,
//         c.verification_code,
//         c.is_verified,

//         o.shop_id,

//         u.name AS supplier_name

//       FROM ${schema}.chalans c
//       LEFT JOIN ${schema}.orders o ON o.row_id = c.order_id
//       LEFT JOIN ${schema}.users u ON u.supplier_id = c.supplier_id

//       WHERE o.shop_id = '${shop_id}'
//       ORDER BY c.cr_on DESC
//     `);

//     console.log("dat", data);

//     const result = [];

//     for (let row of data.data) {
//       // 📥 Fetch items for each chalan
//       const items = await db_query.customQuery(`
//         SELECT
//           s.sweet_name,
//           oi.supplied_quantity

//         FROM ${schema}.order_items oi
//         LEFT JOIN ${schema}.sweets s ON s.row_id = oi.sweet_id

//         WHERE oi.order_id = '${row.order_id}'
//       `);

//       result.push({
//         chalan_id: row.chalan_id,
//         order_id: row.order_id,
//         supplier_name: row.supplier_name,
//         dispatch_date: row.dispatch_date,
//         transport_details: row.transport_details,
//         otp: row.verification_code,
//         is_verified: row.is_verified,
//         items: items.data || [],
//       });
//     }

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Shop challans fetched",
//       data: result,
//     });
//   } catch (error) {
//     console.log("getShopChalanWithOTP error:", error);

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Something went wrong",
//       error: error.message,
//     });
//   }
// }

async function getShopChalanFullDetails(req, res) {
  try {
    const user = req.data;

    // =========================
    // ROLE VALIDATION
    // =========================

    if (user.user_role !== "SHOP_ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only shop admin allowed",
      });
    }

    if (!user.shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID not found in token",
      });
    }

    const shopId = user.shopId;

    // =========================
    // SAFE DATA
    // =========================

    function safeData(response) {
      return response && response.status === 0 && Array.isArray(response.data)
        ? response.data
        : [];
    }

    // =========================
    // 1. FETCH CHALANS
    // =========================

    const chalansRes = await db_query.customQuery(`
      SELECT
        ch.row_id AS chalan_id,
        ch.order_id,
        ch.dispatch_date,
        ch.transport_details,
        ch.verification_code,
        ch.is_verified,

        o.order_status,

        sup.row_id AS supplier_id,
        sup.supplier_name

      FROM ${schema}.chalans ch

      INNER JOIN ${schema}.orders o
        ON o.row_id = ch.order_id

      LEFT JOIN ${schema}.suppliers sup
        ON sup.row_id = ch.supplier_id

      WHERE o.shop_id = '${shopId.replaceAll("'", "`")}'

      ORDER BY ch.cr_on DESC
    `);

    const chalans = safeData(chalansRes);

    const result = [];

    // =========================
    // 2. EACH CHALAN
    // =========================

    for (const ch of chalans) {
      // =========================
      // 3. CHALAN ITEMS
      // =========================

      const chalanItemsRes = await db_query.customQuery(`
        SELECT
          ci.sweet_id,
          s.sweet_name,
          ci.dispatched_quantity

        FROM ${schema}.chalan_items ci

        LEFT JOIN ${schema}.sweets s
          ON s.row_id = ci.sweet_id

        WHERE ci.chalan_id = '${ch.chalan_id}'
      `);

      const chalanItems = safeData(chalanItemsRes);

      // =========================
      // 4. ORDER ITEMS
      // =========================

      const orderItemsRes = await db_query.customQuery(`
        SELECT
          oi.row_id AS order_item_id,
          oi.request_id,
          oi.sweet_id,

          s.sweet_name,
          s.unit,

          oi.quantity AS ordered_qty,
          oi.supplied_quantity,
          oi.item_status,
          oi.reject_reason,

          oi.counter_id,
          c.counter_name,
          c.location

        FROM ${schema}.order_items oi

        LEFT JOIN ${schema}.sweets s
          ON s.row_id = oi.sweet_id

        LEFT JOIN ${schema}.counters c
          ON c.row_id = oi.counter_id

        WHERE oi.order_id = '${ch.order_id}'
      `);

      const orderItems = safeData(orderItemsRes);

      // =========================
      // 5. MERGE
      // =========================

      const finalItems = [];

      for (const oi of orderItems) {
        /*
         * IMPORTANT:
         * request_id identifies the exact
         * counter request for this order item.
         */

        let requestedQty = 0;

        if (oi.request_id) {
          const requestRes = await db_query.customQuery(`
              SELECT quantity
              FROM ${schema}.counter_requests
              WHERE row_id = '${oi.request_id}'
            `);

          const requestData = safeData(requestRes);

          if (requestData.length) {
            requestedQty = Number(requestData[0].quantity || 0);
          }
        }

        // =========================
        // CHALAN QUANTITY
        // =========================

        const chItem = chalanItems.find(
          (item) => item.sweet_id === oi.sweet_id,
        );

        const dispatchedQty = chItem
          ? Number(chItem.dispatched_quantity || 0)
          : 0;

        // =========================
        // FINAL ITEM
        // =========================

        finalItems.push({
          order_item_id: oi.order_item_id,
          request_id: oi.request_id,

          sweet_id: oi.sweet_id,
          sweet_name: oi.sweet_name,
          unit: oi.unit,

          requested_qty: requestedQty,

          ordered_qty: Number(oi.ordered_qty || 0),

          supplied_qty: Number(oi.supplied_quantity || 0),

          dispatched_qty: dispatchedQty,

          item_status: oi.item_status || "PENDING",

          reject_reason: oi.reject_reason,

          counter: {
            counter_id: oi.counter_id,
            counter_name: oi.counter_name,
            location: oi.location,
          },
        });
      }

      // =========================
      // FINAL CHALAN
      // =========================

      result.push({
        chalan_id: ch.chalan_id,

        order_id: ch.order_id,
        order_status: ch.order_status,

        supplier: {
          supplier_id: ch.supplier_id,
          supplier_name: ch.supplier_name,
        },

        dispatch_date: ch.dispatch_date,
        transport_details: ch.transport_details,

        otp: ch.verification_code,
        is_verified: ch.is_verified,

        items: finalItems,
      });
    }

    // =========================
    // RESPONSE
    // =========================

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Full chalan details for verification",
      data: result,
    });
  } catch (error) {
    console.log("getShopChalanFullDetails error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function getDashboardDatarole(req, res) {
  try {
    const user = req.data;
    let result = null;
    let msg = "";
    console.log("user", req);

    switch (user.user_role) {
      case "ADMIN":
        result = await getAdminDashboard();
        msg = "Admin dashboard data";
        break;

      case "SHOP_ADMIN":
        result = await getShopDashboard(user);
        msg = "Shop dashboard data";
        break;

      case "COUNTER_USER":
        result = await getCounterDashboard(user);
        msg = "Counter dashboard data";
        break;

      case "SUPPLIER":
        result = await getSupplierDashboard(user);
        msg = "Supplier dashboard data";
        break;

      default:
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Invalid role",
          data: [],
        });
    }

    return libFunc.sendResponse(res, {
      status: 0,
      msg: msg,
      data: result,
    });
  } catch (error) {
    console.error("Dashboard Error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Failed to fetch dashboard",
      data: [],
    });
  }
}

async function getAdminDashboard() {
  try {
    const summaryQuery = `
      SELECT 
        (SELECT COUNT(*) FROM sms.shops) AS total_shops,
        (SELECT COUNT(*) FROM sms.shops WHERE is_active = true) AS active_shops,
        (SELECT COUNT(*) FROM sms.users) AS total_users,
        (SELECT COUNT(*) FROM sms.suppliers) AS total_suppliers,
        (SELECT COUNT(*) FROM sms.orders) AS total_orders
    `;

    const ordersTrendQuery = `
   SELECT 
  order_date::date::text AS date,
  COUNT(*) as count
FROM sms.orders
GROUP BY order_date::date
ORDER BY date DESC
LIMIT 7;
    `;

    const recentOrdersQuery = `
SELECT 
  o.row_id,
  o.order_status,
  o.order_date,

  s.shop_name,

  c.counter_name,

  STRING_AGG(sw.sweet_name, ', ') AS sweets

FROM sms.orders o

LEFT JOIN sms.shops s 
  ON o.shop_id = s.row_id

LEFT JOIN sms.order_items oi 
  ON oi.order_id = o.row_id

LEFT JOIN sms.sweets sw 
  ON oi.sweet_id = sw.row_id

LEFT JOIN sms.counters c 
  ON oi.counter_id = c.row_id

GROUP BY 
  o.row_id, o.order_status, o.order_date,
  s.shop_name, c.counter_name

ORDER BY o.order_date DESC
LIMIT 10;
    `;

    const [summary, trend, recent] = await Promise.all([
      db_query.customQuery(summaryQuery),
      db_query.customQuery(ordersTrendQuery),
      db_query.customQuery(recentOrdersQuery),
    ]);

    // console.log("symmary", summary, "trend", trend, "recent", recent);

    return {
      summary: summary.data,
      charts: { orders_trend: trend.data },
      recent_orders: recent.data,
    };
  } catch (err) {
    throw err;
  }
}

// async function getShopDashboard(user) {
//   try {
//     const shopId = user.shopId;

//     const summaryQuery = `
//       SELECT
//         COUNT(*) as total_orders,
//         COUNT(*) FILTER (WHERE order_status='PENDING') as pending,
//         COUNT(*) FILTER (WHERE order_status='ACCEPTED') as approved,
//         COUNT(*) FILTER (WHERE order_status='REJECTED') as rejected
//       FROM sms.orders
//       WHERE shop_id = '${shopId}'
//     `;

//     const lowStockQuery = `
//       SELECT
//         i.*,
//         s.sweet_name
//       FROM sms.inventory i

//       JOIN sms.sweets s
//         ON s.row_id = i.sweet_id

//       JOIN sms.counters c
//         ON c.row_id = i.counter_id

//       WHERE i.quantity::int <= i.min_stock
//         AND c.shop_id = '${shopId}'

//       LIMIT 10
//     `;

//     const outStockQuery = `
//       SELECT
//         i.*,
//         s.sweet_name
//       FROM sms.inventory i

//       JOIN sms.sweets s
//         ON s.row_id = i.sweet_id

//       JOIN sms.counters c
//         ON c.row_id = i.counter_id

//       WHERE i.quantity::numeric = 0
//         AND c.shop_id = '${shopId}'
//     `;

//     const expiryQuery = `
//       SELECT
//         i.*,
//         s.sweet_name
//       FROM sms.inventory i

//       LEFT JOIN sms.sweets s
//         ON s.row_id = i.sweet_id

//       WHERE i.expiry_date <= CURRENT_DATE + INTERVAL '2 days'
//         AND i.counter_id IN (
//           SELECT row_id
//           FROM sms.counters
//           WHERE shop_id = '${shopId}'
//         )

//       ORDER BY i.expiry_date ASC
//       LIMIT 10
//     `;

//     const trendQuery = `
//       SELECT
//         order_date::date::text AS date,
//         COUNT(*) AS count
//       FROM sms.orders
//       WHERE shop_id = '${shopId}'
//       GROUP BY order_date::date
//       ORDER BY date DESC
//       LIMIT 7
//     `;

//     const financialQuery = `
//       SELECT
//         COALESCE(
//           SUM(
//             oi.quantity::numeric * s.price
//           ),
//           0
//         ) AS total_amount

//       FROM sms.order_items oi

//       JOIN sms.sweets s
//         ON s.row_id = oi.sweet_id

//       JOIN sms.orders o
//         ON o.row_id = oi.order_id

//       WHERE o.shop_id = '${shopId}'
//     `;

//     const [summary, lowStock, expiry, trend, out, financial] =
//       await Promise.all([
//         db_query.customQuery(summaryQuery),
//         db_query.customQuery(lowStockQuery),
//         db_query.customQuery(expiryQuery),
//         db_query.customQuery(trendQuery),
//         db_query.customQuery(outStockQuery),
//         db_query.customQuery(financialQuery),
//       ]);

//     return {
//       summary: summary.data,

//       inventory: {
//         low_stock: lowStock.data,
//         out_of_stock: out.data,
//         // expiring: expiry.data,
//       },

//       financials: financial.data[0] || {},

//       charts: {
//         orders_trend: trend.data,
//       },

//       alerts: {
//         expiry: expiry.data,
//       },
//     };
//   } catch (err) {
//     throw err;
//   }
// }

async function getShopDashboard(user) {
  try {
    const shopId = user.shopId;

    console.log("SHOP DASHBOARD shopId =>", shopId);

    const summaryQuery = `
      SELECT  
        COUNT(*) AS total_orders, 
        COUNT(*) FILTER (
          WHERE order_status = 'PENDING'
        ) AS pending, 
        COUNT(*) FILTER (
          WHERE order_status = 'ACCEPTED'
        ) AS approved, 
        COUNT(*) FILTER (
          WHERE order_status = 'REJECTED'
        ) AS rejected 
      FROM sms.orders 
      WHERE shop_id = '${shopId}'
    `;

    const lowStockQuery = `
      SELECT 
        i.*,
        s.sweet_name,
        c.row_id AS counter_row_id,
        c.shop_id AS counter_shop_id
      FROM sms.inventory i
      LEFT JOIN sms.sweets s 
        ON s.row_id = i.sweet_id
      LEFT JOIN sms.counters c
        ON c.row_id = i.counter_id
      WHERE i.quantity::numeric <= i.min_stock
        AND c.shop_id = '${shopId}'
      LIMIT 10
    `;

    const outStockQuery = `
      SELECT 
        i.*,
        s.sweet_name,
        c.row_id AS counter_row_id,
        c.shop_id AS counter_shop_id
      FROM sms.inventory i
      LEFT JOIN sms.sweets s 
        ON s.row_id = i.sweet_id
      LEFT JOIN sms.counters c
        ON c.row_id = i.counter_id
      WHERE i.quantity::numeric = 0
        AND c.shop_id = '${shopId}'
    `;

    const expiryQuery = `
      SELECT  
        i.*,
        s.sweet_name,
        c.shop_id AS counter_shop_id
      FROM sms.inventory i
      LEFT JOIN sms.sweets s
        ON s.row_id = i.sweet_id
      LEFT JOIN sms.counters c
        ON c.row_id = i.counter_id
      WHERE i.expiry_date <= CURRENT_DATE + INTERVAL '2 days'
        AND c.shop_id = '${shopId}'
      ORDER BY i.expiry_date ASC
      LIMIT 10
    `;

    const trendQuery = `
      SELECT
        order_date::date::text AS date,
        COUNT(*) AS count
      FROM sms.orders
      WHERE shop_id = '${shopId}'
      GROUP BY order_date::date
      ORDER BY date DESC
      LIMIT 7
    `;

    const financialQuery = `
      SELECT 
        COALESCE(
          SUM(
            oi.quantity::numeric * s.price
          ),
          0
        ) AS total_amount
      FROM sms.order_items oi
      JOIN sms.sweets s
        ON s.row_id = oi.sweet_id
      JOIN sms.orders o
        ON o.row_id = oi.order_id
      WHERE o.shop_id = '${shopId}'
    `;

    const [summary, lowStock, expiry, trend, out, financial] =
      await Promise.all([
        db_query.customQuery(summaryQuery),
        db_query.customQuery(lowStockQuery),
        db_query.customQuery(expiryQuery),
        db_query.customQuery(trendQuery),
        db_query.customQuery(outStockQuery),
        db_query.customQuery(financialQuery),
      ]);

    console.log("SUMMARY =>", summary.data);
    console.log("LOW STOCK =>", lowStock.data);
    console.log("OUT STOCK =>", out.data);
    console.log("EXPIRY =>", expiry.data);
    console.log("TREND =>", trend.data);
    console.log("FINANCIAL =>", financial.data);

    return {
      summary: summary.data,

      inventory: {
        low_stock: lowStock.data,
        out_of_stock: out.data,
      },

      financials: financial.data[0] || {},

      charts: {
        orders_trend: trend.data,
      },

      alerts: {
        expiry: expiry.data,
      },
    };
  } catch (err) {
    throw err;
  }
}
async function getCounterDashboard(user) {
  try {
    const counterId = user.counterId;

    const summaryQuery = `
      SELECT 
        COUNT(*) as total_items
      FROM sms.inventory
      WHERE counter_id = '${counterId}'
    `;

    const inventoryQuery = `
      SELECT i.*, s.sweet_name
      FROM sms.inventory i
      JOIN sms.sweets s ON s.row_id = i.sweet_id
      WHERE i.counter_id = '${counterId}'
      LIMIT 20
    `;

    const requestsQuery = `
SELECT 
  cr.*,
  s.sweet_name
FROM sms.counter_requests cr

LEFT JOIN sms.sweets s 
  ON s.row_id = cr.sweet_id

WHERE cr.counter_id = '${counterId}'
ORDER BY cr.cr_on DESC
LIMIT 10;
    `;

    const expiryQuery = `
SELECT 
  i.*,
  s.sweet_name
FROM sms.inventory i

LEFT JOIN sms.sweets s 
  ON s.row_id = i.sweet_id

WHERE i.counter_id = '${counterId}'
AND i.expiry_date <= CURRENT_DATE + INTERVAL '2 days'
ORDER BY i.expiry_date ASC;
    `;

    const movementQuery = `
    SELECT transaction_type, SUM(quantity::numeric) as total
    FROM sms.stock_transactions
    WHERE counter_id = '${counterId}'
    GROUP BY transaction_type
  `;

    const [summary, inventory, requests, expiry, movement] = await Promise.all([
      db_query.customQuery(summaryQuery),
      db_query.customQuery(inventoryQuery),
      db_query.customQuery(requestsQuery),
      db_query.customQuery(expiryQuery),
      db_query.customQuery(movementQuery),
    ]);

    return {
      summary: summary.data,
      inventory: inventory.data,
      requests: requests.data,
      charts: {
        stock_movement: movement.data,
      },
      alerts: {
        expiry: expiry.data,
      },
    };
  } catch (err) {
    throw err;
  }
}

async function getSupplierDashboard(user) {
  try {
    const supplierId = user.supplierId;

    const summaryQuery = `
      SELECT 
        COUNT(*) as total_orders,
        COUNT(*) FILTER (WHERE order_status='PENDING') as pending,
        COUNT(*) FILTER (WHERE order_status='APPROVED') as approved,
        COUNT(*) FILTER (WHERE order_status='REJECTED') as rejected
      FROM sms.orders
      WHERE supplier_id = '${supplierId}'
    `;

    const ordersQuery = `
SELECT 
  o.row_id,
  o.order_status,
   (o.order_date AT TIME ZONE 'Asia/Kolkata') AS order_date,

  s.shop_name,

  STRING_AGG(DISTINCT c.counter_name, ', ') AS counters

FROM sms.orders o

LEFT JOIN sms.shops s 
  ON s.row_id = o.shop_id

LEFT JOIN sms.order_items oi 
  ON oi.order_id = o.row_id

LEFT JOIN sms.counters c 
  ON c.row_id = oi.counter_id

WHERE o.supplier_id = '${supplierId}'

GROUP BY 
  o.row_id, o.order_status, o.order_date, s.shop_name

ORDER BY o.order_date DESC
LIMIT 10;
    `;

    const returnsQuery = `
      SELECT r.*
      FROM sms.returns r
      JOIN sms.orders o ON o.row_id = r.order_id
      WHERE o.supplier_id = '${supplierId}'
      LIMIT 10
    `;

    const trendQuery = `
      SELECT DATE(order_date) as date, COUNT(*) as count
      FROM sms.orders
      WHERE supplier_id = '${supplierId}'
      GROUP BY DATE(order_date)
      ORDER BY date DESC
      LIMIT 7
    `;

    const pendingItemsQuery = `
    SELECT COUNT(*) as pending_items
    FROM sms.order_items oi
    JOIN sms.orders o ON o.row_id = oi.order_id
    WHERE o.supplier_id = '${supplierId}'
    AND oi.item_status = 'PENDING'
  `;

    const chalanQuery = `
    SELECT COUNT(*) as unverified
    FROM sms.chalans
    WHERE supplier_id = '${supplierId}' AND is_verified = false
  `;

    const [summary, orders, returns, trend, pending, chalan] =
      await Promise.all([
        db_query.customQuery(summaryQuery),
        db_query.customQuery(ordersQuery),
        db_query.customQuery(returnsQuery),
        db_query.customQuery(trendQuery),
        db_query.customQuery(pendingItemsQuery),
        db_query.customQuery(chalanQuery),
      ]);

    return {
      summary: summary.data,
      orders: orders.data,
      returns: returns.data,
      charts: {
        orders_trend: trend.data,
      },
      stats: {
        pending_items: pending.data[0]?.pending_items || 0,
        unverified_chalans: chalan.data[0]?.unverified || 0,
      },
    };
  } catch (err) {
    throw err;
  }
}

const { exec } = require("child_process");

function backupDatabase() {
  return new Promise((resolve, reject) => {
    const backupDir = path.join(__dirname, "backups");

    // 📁 ensure folder exists
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir);
    }

    const fileName = `backup_${Date.now()}.sql`;
    const filePath = path.join(backupDir, fileName);

    const pgDumpPath = `"E:\\PostgresSQL18\\bin\\pg_dump.exe"`;

    // ✅ clean command (no set PGPASSWORD)
    const command = `${pgDumpPath} -U postgres -h localhost -p 5432 -d stock_magement -f "${filePath}"`;

    exec(
      command,
      {
        env: {
          ...process.env,
          PGPASSWORD: "root", // 👈 yaha password do
        },
      },
      (error, stdout, stderr) => {
        if (error) {
          console.error("Backup Error:", error);
          return reject(error);
        }

        console.log("Backup Created:", filePath);
        resolve(filePath);
      },
    );
  });
}

async function backupAPI(req, res) {
  try {
    const file = await backupDatabase();

    res.json({
      success: true,
      message: "Backup created ✅",
      file,
    });
  } catch (err) {
    res.status(500).json({
      message: "Backup failed",
    });
  }
}

async function restoreDatabase(fileName) {
  return new Promise(async (resolve, reject) => {
    try {
      const filePath = path.join(__dirname, "backups", fileName);

      const psqlPath = `"E:\\PostgresSQL18\\bin\\psql.exe"`;

      // 🔥 STEP 1: CLEAN DB (DROP ALL TABLES)
      await db_query.customQuery(`
        DO $$ DECLARE
          r RECORD;
        BEGIN
          FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'sms')
          LOOP
            EXECUTE 'DROP TABLE IF EXISTS sms.' || quote_ident(r.tablename) || ' CASCADE';
          END LOOP;
        END $$;
      `);

      console.log("All tables dropped ✅");

      // 🔥 STEP 2: RESTORE
      const command = `${psqlPath} -U postgres -h localhost -p 5432 -d stock_magement -f "${filePath}"`;

      exec(
        command,
        {
          env: {
            ...process.env,
            PGPASSWORD: "root",
          },
        },
        (error, stdout, stderr) => {
          if (error) {
            console.error("Restore Error:", error);
            return reject(error);
          }

          console.log("Restore Done ✅");
          resolve("Restore successful");
        },
      );
    } catch (err) {
      reject(err);
    }
  });
}

async function restoreAPI(req, res) {
  try {
    const { fileName } = req.data;

    if (!fileName) {
      return res.status(400).json({
        message: "fileName required",
      });
    }

    await restoreDatabase(fileName);

    res.json({
      success: true,
      message: "Database restored (clean + restore) ✅",
    });
  } catch (err) {
    res.status(500).json({
      message: "Restore failed",
    });
  }
}

async function deleteAllData() {
  try {
    // await db_query.customQuery(`
    //   TRUNCATE TABLE
    //   sms.audit_logs,
    //   sms.notifications,
    //   sms.counter_requests,
    //   sms.expiry_logs,
    //   sms.returns,
    //   sms.chalans,
    //   sms.order_items,
    //   sms.orders,
    //   sms.stock_transactions,
    //   sms.inventory
    //   RESTART IDENTITY CASCADE;
    // `);

    await db_query.customQuery(`
  TRUNCATE TABLE 
  sms.audit_logs,
  sms.notifications,
  sms.counter_requests,
  sms.expiry_logs,
  sms.returns,
  sms.chalans,
  sms.order_items,
  sms.orders,
  sms.stock_transactions,
  sms.inventory,
  sms.sweets,
  sms.categories,
  sms.departments,
  sms.suppliers,
  sms.users,
  sms.counters,
  sms.shops
  RESTART IDENTITY CASCADE;
`);

    return "All transactional data deleted ✅";
  } catch (error) {
    console.error("Delete Error:", error);
    throw error;
  }
}

async function insertDefaultAdmin() {
  try {
    await db_query.customQuery(`
      INSERT INTO sms.users (
        row_id,
        name,
        email,
        phone,
        password,
        role
      ) VALUES (
        '1773576248141_czEK',
        'test 1owner',
        't2estshop@gmail.com',
        '9999999999',
        '123456',
        'ADMIN'
      );
    `);

    console.log("Default admin created ✅");
  } catch (error) {
    console.error("Admin Insert Error:", error);
    throw error;
  }
}

async function deleteAPI(req, res) {
  try {
    // const user = req.user;

    // // 🔐 Role check
    // if (user.role !== "SUPER_ADMIN") {
    //   return res.status(403).json({
    //     message: "Unauthorized"
    //   });
    // }

    // // ⚠️ Confirmation check
    // if (req.body.confirm !== "DELETE") {
    //   return res.status(400).json({
    //     message: "Type DELETE to confirm"
    //   });
    // }

    // 🔥 STEP 1: AUTO BACKUP BEFORE DELETE
    const backupFile = await backupDatabase();

    console.log("Backup created before delete:", backupFile);

    await deleteAllData();

    // 🔥 STEP 3: Insert default admin
    await insertDefaultAdmin();

    res.json({
      success: true,
      message: "Data deleted successfully 🚀",
    });
  } catch (err) {
    res.status(500).json({
      message: "Delete failed",
    });
  }
}

// 👉 Delete karo:

// orders, stock, logs, etc.

// 👉 ❌ Delete mat karo:

// shops
// users
// suppliers
// categories
// sweets
// departments

async function deleteNecessaryData() {
  try {
    await db_query.customQuery(`
      TRUNCATE TABLE

        sms.audit_logs,

        sms.notifications,

        sms.counter_requests,

        sms.expiry_logs,

        sms.returns,

        sms.chalans,

        sms.order_items,

        sms.orders,

        sms.stock_transactions,

        sms.inventory

      RESTART IDENTITY CASCADE;
    `);

    return "Transactional data deleted successfully";
  } catch (error) {
    console.error("Delete Error:", error);

    throw error;
  }
}

async function deleteAPIforcleandata(req, res) {
  try {
    // 🔥 Delete transactional
    await deleteNecessaryData();

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Transactional data deleted successfully",
      data: [],
    });
  } catch (err) {
    console.error("deleteAPIforcleandata error:", err);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Delete failed",
      error: err.message,
      data: [],
    });
  }
}

// const { exec } = require("child_process");
// const path = require("path");
// const fs = require("fs");

// function backupDatabase() {
//   return new Promise((resolve, reject) => {
//     // 📁 Use process.cwd() (VPS safe)
//     const backupDir = path.join(process.cwd(), "backups");

//     // 📁 Ensure folder exists
//     if (!fs.existsSync(backupDir)) {
//       fs.mkdirSync(backupDir, { recursive: true });
//     }

//     const fileName = `backup_${Date.now()}.sql`;
//     const filePath = path.join(backupDir, fileName);

//     // 🔥 VPS command (NO .exe, NO windows path)
//     const command = `pg_dump -U ${process.env.DB_USER} -h ${process.env.DB_HOST} -p ${process.env.DB_PORT} -d ${process.env.DB_NAME} -f "${filePath}"`;

//     exec(
//       command,
//       {
//         env: {
//           ...process.env,
//           PGPASSWORD: process.env.DB_PASSWORD, // 🔐 secure
//         },
//       },
//       (error, stdout, stderr) => {
//         if (error) {
//           console.error("Backup Error:", error);
//           console.error("stderr:", stderr);
//           return reject(error);
//         }

//         console.log("Backup Created:", filePath);
//         resolve(fileName); // sirf fileName return karo
//       }
//     );
//   });
// }

// // API
// async function backupAPI(req, res) {
//   try {
//     const fileName = await backupDatabase();

//     res.json({
//       success: true,
//       message: "Backup created ✅",
//       fileName,
//       downloadUrl: `/backups/${fileName}`, // 👈 optional
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({
//       message: "Backup failed",
//     });
//   }
// }

// const { exec } = require("child_process");
// const path = require("path");
// const fs = require("fs");

// async function restoreDatabase(fileName) {
//   return new Promise(async (resolve, reject) => {
//     try {
//       // 📁 VPS safe path
//       const backupDir = path.join(process.cwd(), "backups");
//       const filePath = path.join(backupDir, fileName);

//       // 🔒 Check file exists
//       if (!fs.existsSync(filePath)) {
//         return reject(new Error("Backup file not found"));
//       }

//       // 🔥 STEP 1: DROP ALL TABLES (clean DB)
//       await db_query.customQuery(`
//         DO $$ DECLARE
//           r RECORD;
//         BEGIN
//           FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'sms')
//           LOOP
//             EXECUTE 'DROP TABLE IF EXISTS sms.' || quote_ident(r.tablename) || ' CASCADE';
//           END LOOP;
//         END $$;
//       `);

//       console.log("All tables dropped ✅");

//       // 🔥 STEP 2: RESTORE (Linux command)
//       const command = `psql -U ${process.env.DB_USER} -h ${process.env.DB_HOST} -p ${process.env.DB_PORT} -d ${process.env.DB_NAME} -f "${filePath}"`;

//       exec(
//         command,
//         {
//           env: {
//             ...process.env,
//             PGPASSWORD: process.env.DB_PASSWORD,
//           },
//         },
//         (error, stdout, stderr) => {
//           if (error) {
//             console.error("Restore Error:", error);
//             console.error("stderr:", stderr);
//             return reject(error);
//           }

//           console.log("Restore Done ✅");
//           resolve("Restore successful");
//         }
//       );

//     } catch (err) {
//       reject(err);
//     }
//   });
// }

// async function restoreAPI(req, res) {
//   try {
//     const { fileName } = req.data;

//     if (!fileName) {
//       return res.status(400).json({
//         message: "fileName required",
//       });
//     }

//     await restoreDatabase(fileName);

//     res.json({
//       success: true,
//       message: "Database restored (clean + restore) ✅",
//     });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({
//       message: "Restore failed",
//     });
//   }
// }

// async function deleteAllData() {
//   const client = await db_query.getClient(); // assuming pool

//   try {
//     await client.query("BEGIN");

//     await client.query(`
//       TRUNCATE TABLE
//       sms.audit_logs,
//       sms.notifications,
//       sms.counter_requests,
//       sms.expiry_logs,
//       sms.returns,
//       sms.chalans,
//       sms.order_items,
//       sms.orders,
//       sms.stock_transactions,
//       sms.inventory,
//       sms.sweets,
//       sms.categories,
//       sms.departments,
//       sms.suppliers,
//       sms.users,
//       sms.counters,
//       sms.shops
//       RESTART IDENTITY CASCADE;
//     `);

//     await client.query("COMMIT");

//     return "All data deleted ✅";

//   } catch (error) {
//     await client.query("ROLLBACK");
//     console.error("Delete Error:", error);
//     throw error;
//   } finally {
//     client.release();
//   }
// }

// async function insertDefaultData() {
//   try {
//     // 🔐 Password hash (recommended)
//     const bcrypt = require("bcrypt");
//     const hashedPassword = await bcrypt.hash("123456", 10);

//     // ✅ Default Shop
//     await db_query.customQuery(`
//       INSERT INTO sms.shops (row_id, shop_name, cr_on, up_on)
//       VALUES ('SHOP_1', 'Default Shop', now(), now());
//     `);

//     // ✅ Default Counter
//     await db_query.customQuery(`
//       INSERT INTO sms.counters (row_id, shop_id, counter_name, cr_on, up_on)
//       VALUES ('COUNTER_1', 'SHOP_1', 'Main Counter', now(), now());
//     `);

//     // ✅ Default Admin
//     await db_query.customQuery(`
//       INSERT INTO sms.users (
//         row_id,
//         name,
//         email,
//         phone,
//         password,
//         role,
//         shop_id,
//         counter_id,
//         cr_on,
//         up_on
//       ) VALUES (
//         'ADMIN_1',
//         'Admin',
//         'admin@gmail.com',
//         '9999999999',
//         '${hashedPassword}',
//         'ADMIN',
//         'SHOP_1',
//         'COUNTER_1',
//         now(),
//         now()
//       );
//     `);

//     console.log("Default system recreated ✅");

//   } catch (error) {
//     console.error("Default Insert Error:", error);
//     throw error;
//   }
// }

// async function deleteAPI(req, res) {
//   try {
//     // 🔐 PRODUCTION SAFETY
//     if (req.body.confirm !== "DELETE") {
//       return res.status(400).json({
//         message: "Type DELETE to confirm ⚠️",
//       });
//     }

//     // 🔐 Role check (optional but recommended)
//     // if (req.user.role !== "SUPER_ADMIN") {
//     //   return res.status(403).json({ message: "Unauthorized" });
//     // }

//     // 🔥 STEP 1: Backup
//     const backupFile = await backupDatabase();
//     console.log("Backup created:", backupFile);

//     // 🔥 STEP 2: Delete
//     await deleteAllData();

//     // 🔥 STEP 3: Recreate system
//     await insertDefaultData();

//     res.json({
//       success: true,
//       message: "System reset successfully 🚀",
//       backupFile
//     });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({
//       message: "Delete failed",
//     });
//   }
// }

// async function deleteNecessaryData() {
//   const client = await db_query.getClient();

//   try {
//     await client.query("BEGIN");

//     await client.query(`
//       TRUNCATE TABLE
//       sms.audit_logs,
//       sms.notifications,
//       sms.counter_requests,
//       sms.expiry_logs,
//       sms.returns,
//       sms.chalans,
//       sms.order_items,
//       sms.orders,
//       sms.stock_transactions,
//       sms.inventory
//       RESTART IDENTITY CASCADE;
//     `);

//     await client.query("COMMIT");

//     return "Transactional data deleted ✅";

//   } catch (error) {
//     await client.query("ROLLBACK");
//     console.error("Delete Error:", error);
//     throw error;
//   } finally {
//     client.release();
//   }
// }

// async function deleteAPIforcleandata(req, res) {
//   try {
//     // 🔐 Confirmation required
//     if (req.body.confirm !== "CLEAN") {
//       return res.status(400).json({
//         message: "Type CLEAN to confirm ⚠️",
//       });
//     }

//     // 🔐 Role check (recommended)
//     // if (req.user.role !== "SUPER_ADMIN") {
//     //   return res.status(403).json({
//     //     message: "Unauthorized",
//     //   });
//     // }

//     // 🔥 STEP 1: Backup
//     const backupFile = await backupDatabase();
//     console.log("Backup created:", backupFile);

//     // 🔥 STEP 2: Delete transactional data
//     await deleteNecessaryData();

//     res.json({
//       success: true,
//       message: "Transactional data cleaned successfully ✅",
//       backupFile,
//     });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({
//       message: "Clean failed",
//     });
//   }
// }

async function getCounterDashboardRequests(req, res) {
  try {
    const user = req.data;

    const requestTable = schema + ".counter_requests";
    const counterTable = schema + ".counters";
    const sweetTable = schema + ".sweets";
    const orderItemTable = schema + ".order_items";

    // 🔒 Only Counter User
    if (user.user_role !== "COUNTER_USER") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    const counterId = user.counterId || user.counter_id;

    if (!counterId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid counter",
      });
    }

    const result = await db_query.customQuery(`
      SELECT
        r.row_id,

        -- Requested quantity
        r.quantity AS requested_quantity,

        -- Supplied quantity
        COALESCE(
          SUM(oi.supplied_quantity),
          0
        ) AS supplied_quantity,

        -- Pending quantity
        GREATEST(
          r.quantity - COALESCE(SUM(oi.supplied_quantity), 0),
          0
        ) AS pending_quantity,

        oi.item_status,

        TO_CHAR(
          r.cr_on,
          'YYYY-MM-DD HH24:MI:SS'
        ) AS cr_on,

        s.row_id AS sweet_id,
        s.sweet_name,
        s.unit

      FROM ${requestTable} r

      LEFT JOIN ${counterTable} c
        ON c.row_id = r.counter_id

      LEFT JOIN ${sweetTable} s
        ON s.row_id = r.sweet_id

      LEFT JOIN ${orderItemTable} oi
        ON oi.counter_id = r.counter_id
        AND oi.sweet_id = r.sweet_id

      WHERE r.counter_id = '${counterId}'

      GROUP BY
        r.row_id,
        r.quantity,
        oi.item_status,
        r.cr_on,
        s.row_id,
        s.sweet_name,
        s.unit

      ORDER BY r.cr_on DESC

      LIMIT 10
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Last 10 counter requests fetched successfully",
      data: result.data || [],
    });
  } catch (error) {
    console.log("getCounterDashboardRequests error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function assignSweetToCounter(req, res) {
  try {
    const mappingTable = schema + ".counter_sweets";
    const counterTable = schema + ".counters";
    const sweetTable = schema + ".sweets";

    const { counter_ids, sweet_id } = req.data || {};

    const user = req.data;

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Basic validation
    // =====================================
    if (!sweet_id || !Array.isArray(counter_ids) || counter_ids.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Sweet and at least one counter are required",
      });
    }

    const sweetId = sweet_id.trim();

    // =====================================
    // Shop ID from token
    // =====================================
    const shopId = user.shopId;

    if (user.user_role === "SHOP_ADMIN" && !shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID not found in token",
      });
    }

    // =====================================
    // Remove duplicate counter IDs
    // =====================================
    const uniqueCounterIds = [
      ...new Set(counter_ids.filter((id) => id).map((id) => id.trim())),
    ];

    if (uniqueCounterIds.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Valid counter IDs are required",
      });
    }

    // =====================================
    // Check Sweet exists
    // =====================================
    const sweetCheck = await db_query.customQuery(`
      SELECT
        row_id,
        sweet_name
      FROM ${sweetTable}
      WHERE row_id = '${sweetId}'
      AND is_active = true
    `);

    if (!sweetCheck.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid sweet",
      });
    }

    // =====================================
    // Counter IDs for SQL
    // =====================================
    const counterIdsSql = uniqueCounterIds
      .map((id) => `'${id.replaceAll("'", "`")}'`)
      .join(",");

    // =====================================
    // Check all counters
    // =====================================
    const counterCheck = await db_query.customQuery(`
      SELECT
        row_id,
        shop_id,
        counter_name
      FROM ${counterTable}
      WHERE row_id IN (${counterIdsSql})
    `);

    if (
      !counterCheck.data ||
      counterCheck.data.length !== uniqueCounterIds.length
    ) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "One or more invalid counters",
      });
    }

    // =====================================
    // SHOP_ADMIN
    // Counter must belong to token shop
    // =====================================
    if (user.user_role === "SHOP_ADMIN") {
      const invalidCounter = counterCheck.data.find(
        (counter) => counter.shop_id !== shopId,
      );

      if (invalidCounter) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "You cannot assign sweet to another shop counter",
        });
      }
    }

    // =====================================
    // Check existing mappings
    // =====================================
    const existingMapping = await db_query.customQuery(`
      SELECT
        row_id,
        shop_id,
        counter_id,
        sweet_id,
        is_active
      FROM ${mappingTable}
      WHERE sweet_id = '${sweetId}'
      AND counter_id IN (${counterIdsSql})
    `);

    const existingMap = new Map();

    if (existingMapping.data?.length) {
      existingMapping.data.forEach((item) => {
        existingMap.set(item.counter_id, item);
      });
    }

    // =====================================
    // Separate counters
    // =====================================
    const alreadyAssigned = [];
    const inactiveMappings = [];
    const newCounterIds = [];

    uniqueCounterIds.forEach((counterId) => {
      const existing = existingMap.get(counterId);

      // No mapping exists
      if (!existing) {
        newCounterIds.push(counterId);
      }

      // Mapping exists and active
      else if (existing.is_active === true) {
        alreadyAssigned.push(counterId);
      }

      // Mapping exists but inactive
      else {
        inactiveMappings.push(existing);
      }
    });

    // =====================================
    // Reactivate inactive mappings
    // =====================================
    for (const mapping of inactiveMappings) {
      await db_query.customQuery(`
        UPDATE ${mappingTable}
        SET
          is_active = true,
          shop_id = '${shopId}',
          up_on = now()
        WHERE row_id = '${mapping.row_id}'
      `);
    }

    // =====================================
    // Create new mappings
    // =====================================
    const createdCounters = [];

    for (const counterId of newCounterIds) {
      const columns = {
        row_id: libFunc.randomid(),

        // Shop ID from token
        shop_id: shopId,

        // Counter selected by user
        counter_id: counterId,

        // Sweet selected by user
        sweet_id: sweetId,

        is_active: true,
      };

      await db_query.addData(
        mappingTable,
        columns,
        null,
        "Counter Sweet Mapping",
      );

      createdCounters.push(counterId);
    }

    // =====================================
    // Final counts
    // =====================================
    const assignedCount = createdCounters.length + inactiveMappings.length;

    const alreadyAssignedCount = alreadyAssigned.length;

    // =====================================
    // Partial success
    // Some already assigned
    // =====================================
    if (alreadyAssignedCount > 0) {
      return libFunc.sendResponse(res, {
        status: 1,

        msg:
          `${assignedCount} counter(s) assigned successfully, ` +
          `${alreadyAssignedCount} counter(s) already had this sweet assigned`,

        data: {
          shop_id: shopId,
          sweet_id: sweetId,

          assigned_count: assignedCount,

          assigned_counter_ids: [
            ...createdCounters,
            ...inactiveMappings.map((item) => item.counter_id),
          ],

          already_assigned_count: alreadyAssignedCount,

          already_assigned_counter_ids: alreadyAssigned,
        },
      });
    }

    // =====================================
    // Full success
    // =====================================
    return libFunc.sendResponse(res, {
      status: 0,

      msg: `Sweet assigned successfully to ` + `${assignedCount} counter(s)`,

      data: {
        shop_id: shopId,
        sweet_id: sweetId,

        assigned_count: assignedCount,

        assigned_counter_ids: [
          ...createdCounters,
          ...inactiveMappings.map((item) => item.counter_id),
        ],

        already_assigned_count: 0,
        already_assigned_counter_ids: [],
      },
    });
  } catch (error) {
    console.log("assignSweetToCounter error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

async function fetchCounterSweets(req, res) {
  try {
    const user = req.data;

    const { search } = req.data || {};

    // =====================================
    // Role validation
    // =====================================
    if (!["ADMIN", "SHOP_ADMIN", "COUNTER_USER"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    // =====================================
    // Counter ID from token
    // =====================================
    const counterId = user.counterId;

    if (!counterId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Counter ID not found in token",
      });
    }

    // =====================================
    // Shop ID from token
    // =====================================
    const shopId = user.shopId;

    // =====================================
    // Conditions
    // =====================================
    let conditions = [
      `s.is_active = true`,
      `cs.counter_id = '${counterId}'`,
      `cs.is_active = true`,
    ];

    // =====================================
    // SHOP_ADMIN
    // Counter must belong to user's shop
    // =====================================
    if (user.user_role === "SHOP_ADMIN") {
      if (!shopId) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Shop ID not found in token",
        });
      }

      conditions.push(`counter.shop_id = '${shopId}'`);
    }

    // =====================================
    // Search
    // =====================================
    if (search) {
      const safeSearch = search.trim().replaceAll("'", "`");

      conditions.push(`
        (
          LOWER(s.sweet_name)
            LIKE LOWER('%${safeSearch}%')

          OR LOWER(cat.category_name)
            LIKE LOWER('%${safeSearch}%')

          OR LOWER(d.department_name)
            LIKE LOWER('%${safeSearch}%')

          OR LOWER(sup.supplier_name)
            LIKE LOWER('%${safeSearch}%')
        )
      `);
    }

    // =====================================
    // Final Query
    // =====================================
    const sql = `
      SELECT
        s.row_id,
        s.sweet_name,
        s.hindi_sweets_name,

        /* BASIC UNIT */
        s.unit,

        /* BULK UNIT */
        s.bulk_unit,

        /* BASIC → BULK CONVERSION */
        s.bulk_conversion,

        /* BASIC PRICE */
        s.price,

        /* BULK PRICE */
        s.bulk_price,

        s.shelf_life_days,
        s.description,
        s.image_url,
        s.return_type,

        cat.row_id AS category_id,
        cat.category_name,

        d.row_id AS department_id,
        d.department_name,

        sup.row_id AS supplier_id,
        sup.supplier_name,

        counter.row_id AS counter_id,
        counter.counter_name,

        cs.shop_id,
        cs.is_active AS is_assigned,

        cs.cr_on AS assigned_on,
        cs.up_on AS assignment_updated_on

      FROM ${schema}.counter_sweets cs

      INNER JOIN ${schema}.sweets s
        ON s.row_id = cs.sweet_id

      INNER JOIN ${schema}.counters counter
        ON counter.row_id = cs.counter_id

      LEFT JOIN ${schema}.categories cat
        ON cat.row_id = s.category_id

      LEFT JOIN ${schema}.departments d
        ON d.row_id = cat.department_id

      LEFT JOIN ${schema}.suppliers sup
        ON sup.row_id = s.supplier_id

      WHERE ${conditions.join(" AND ")}

      ORDER BY s.cr_on DESC
    `;

    // console.log("Final Query:", sql);

    const result = await db_query.customQuery(sql);

    return libFunc.sendResponse(res, result);
  } catch (error) {
    console.log("fetchCounterSweets error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}

// async function downloadDepartmentSlipPDF(req, res) {
//   try {
//     const { order_id } = req.data || {};

//     if (!order_id) {
//       return res.status(400).send("Order ID required");
//     }

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const shopTable = schema + ".shops";
//     const sweetTable = schema + ".sweets";
//     const counterTable = schema + ".counters";
//     const categoryTable = schema + ".categories";
//     const departmentTable = schema + ".departments";

//     const safeOrderId = order_id.trim().replaceAll("'", "`");

//     // =====================================================
//     // GET ORDER + CHECK SUPPLIER ACCEPTANCE
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,
//         o.order_date,
//         o.supplier_id,

//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.address AS shop_address,
//         sh.city,
//         sh.state,
//         sh.phone AS shop_phone,

//         oi.row_id AS order_item_id,
//         oi.quantity,
//         oi.item_status,
//         oi.counter_id,

//         sw.row_id AS sweet_id,
//         COALESCE(
//           sw.sweet_name,
//           'Unknown Sweet'
//         ) AS sweet_name,

//         COALESCE(
//           sw.unit,
//           '-'
//         ) AS unit,

//         c.row_id AS counter_id,
//         COALESCE(
//           c.counter_name,
//           'Default Counter'
//         ) AS counter_name,

//         c.location AS counter_location,

//         cat.row_id AS category_id,
//         COALESCE(
//           cat.category_name,
//           'Others'
//         ) AS category_name,

//         d.row_id AS department_id,
//         COALESCE(
//           d.department_name,
//           'Others'
//         ) AS department_name

//       FROM ${orderTable} o

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${departmentTable} d
//         ON d.row_id = cat.department_id

//       WHERE o.row_id = '${safeOrderId}'
//       AND o.order_status = 'ACCEPTED'

//       ORDER BY
//         d.department_name ASC,
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     const data = result.data || [];

//     // =====================================================
//     // SUPPLIER HAS NOT ACCEPTED
//     // =====================================================

//     if (data.length === 0) {
//       // Check whether order exists
//       const orderCheck = await db_query.customQuery(`
//         SELECT
//           row_id,
//           order_status
//         FROM ${orderTable}
//         WHERE row_id = '${safeOrderId}'
//       `);

//       const orderData = orderCheck.data || [];

//       if (orderData.length === 0) {
//         return res.status(404).send("Order not found");
//       }

//       if (orderData[0].order_status !== "ACCEPTED") {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Department slip is not available. Supplier must accept the order first.",
//         });
//       }

//       return res.status(404).send("No department items found");
//     }

//     const order = data[0];

//     // =====================================================
//     // DISPLAY ORDER ID
//     // =====================================================

//     const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(
//       6,
//       "0",
//     )}`;

//     // =====================================================
//     // DEPARTMENT GROUPING
//     // =====================================================

//     const departmentGrouped = {};

//     data.forEach((item) => {
//       const departmentId = item.department_id || "NO_DEPARTMENT";

//       const departmentName = item.department_name || "Others";

//       if (!departmentGrouped[departmentId]) {
//         departmentGrouped[departmentId] = {
//           department_name: departmentName,
//           items: [],
//         };
//       }

//       departmentGrouped[departmentId].items.push(item);
//     });

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "./public/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "DepartmentSlips");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `DepartmentSlip_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     const doc = new PDFDocument({
//       margin: 40,
//       size: "A4",
//     });

//     doc.pipe(fs.createWriteStream(filePath));

//     // =====================================================
//     // DEPARTMENT PAGES
//     // =====================================================

//     const departments = Object.values(departmentGrouped);

//     departments.forEach((department, departmentIndex) => {
//       if (departmentIndex > 0) {
//         doc.addPage();
//       }

//       // =================================================
//       // HEADER
//       // =================================================

//       doc
//         .fontSize(18)
//         .font("Helvetica-Bold")
//         .fillColor("#000")
//         .text("DEPARTMENT SLIP", {
//           align: "center",
//         });

//       doc.moveDown(0.4);

//       doc.fontSize(14).font("Helvetica-Bold").text(department.department_name, {
//         align: "center",
//       });

//       doc.moveDown();

//       // =================================================
//       // ORDER INFO
//       // =================================================

//       doc.fontSize(10).font("Helvetica");

//       doc.text(`Order ID: ${orderDisplayId}`);

//       doc.text(`Status: ${order.order_status}`);

//       doc.text(
//         `Date: ${
//           order.order_date
//             ? new Date(order.order_date).toLocaleDateString()
//             : "-"
//         }`,
//       );

//       doc.text(`Shop: ${order.shop_name || "-"}`);

//       doc.moveDown();

//       doc.moveTo(40, doc.y).lineTo(550, doc.y).stroke();

//       doc.moveDown();

//       // =================================================
//       // TABLE HEADER
//       // =================================================

//       let y = doc.y;

//       const startX = 40;
//       const rowHeight = 22;

//       const colWidths = {
//         counter: 150,
//         category: 130,
//         sweet: 160,
//         qty: 60,
//       };

//       doc.rect(startX, y, 500, rowHeight).fill("#e5e5e5");

//       doc.fillColor("#000").fontSize(9).font("Helvetica-Bold");

//       doc.text("Counter", startX + 5, y + 6, {
//         width: colWidths.counter,
//       });

//       doc.text("Category", startX + colWidths.counter + 5, y + 6, {
//         width: colWidths.category,
//       });

//       doc.text(
//         "Sweet",
//         startX + colWidths.counter + colWidths.category + 5,
//         y + 6,
//         {
//           width: colWidths.sweet,
//         },
//       );

//       doc.text(
//         "Qty",
//         startX + colWidths.counter + colWidths.category + colWidths.sweet,
//         y + 6,
//         {
//           width: colWidths.qty,
//           align: "center",
//         },
//       );

//       y += rowHeight;

//       // =================================================
//       // ITEMS
//       // =================================================

//       let total = 0;

//       department.items.forEach((item, index) => {
//         const qty = Number(item.quantity || 0);

//         total += qty;

//         if (index % 2 === 0) {
//           doc.rect(startX, y, 500, rowHeight).fill("#fafafa");
//         }

//         doc.fillColor("#000").fontSize(8).font("Helvetica");

//         doc.text(item.counter_name || "-", startX + 5, y + 6, {
//           width: colWidths.counter - 10,
//           ellipsis: true,
//         });

//         doc.text(
//           item.category_name || "-",
//           startX + colWidths.counter + 5,
//           y + 6,
//           {
//             width: colWidths.category - 10,
//             ellipsis: true,
//           },
//         );

//         doc.text(
//           item.sweet_name || "-",
//           startX + colWidths.counter + colWidths.category + 5,
//           y + 6,
//           {
//             width: colWidths.sweet - 10,
//             ellipsis: true,
//           },
//         );

//         doc.text(
//           `${qty} ${item.unit || ""}`,
//           startX + colWidths.counter + colWidths.category + colWidths.sweet,
//           y + 6,
//           {
//             width: colWidths.qty,
//             align: "center",
//           },
//         );

//         y += rowHeight;
//       });

//       // =================================================
//       // TOTAL
//       // =================================================

//       doc.rect(startX, y, 500, rowHeight).fill("#e8f8f5");

//       doc.fillColor("#000").fontSize(10).font("Helvetica-Bold");

//       doc.text("TOTAL", startX + 5, y + 6);

//       doc.text(
//         total.toString(),
//         startX + colWidths.counter + colWidths.category + colWidths.sweet,
//         y + 6,
//         {
//           width: colWidths.qty,
//           align: "center",
//         },
//       );

//       // =================================================
//       // FOOTER
//       // =================================================

//       doc.moveDown(3);

//       doc
//         .fontSize(8)
//         .font("Helvetica")
//         .fillColor("gray")
//         .text("Department Production Slip", {
//           align: "center",
//         });

//       doc.fillColor("#000");
//     });

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     const fileUrl = `./public/uploads/DepartmentSlips/${fileName}`;

//     const serverUrl = "https://api.joswee.cloud";

//     return libFunc.sendResponse(res, {
//       status: 0,
//       msg: "Department slip generated successfully",
//       filePath: serverUrl + fileUrl,
//     });
//   } catch (error) {
//     console.log("downloadDepartmentSlipPDF error:", error);

//     return res.status(500).send("Error generating department slip");
//   }
// }

// async function downloadDepartmentSlipPDF(req, res) {
//   try {
//     const { order_id } = req.data || {};

//     if (!order_id) {
//       return res.status(400).send("Order ID required");
//     }

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const shopTable = schema + ".shops";
//     const sweetTable = schema + ".sweets";
//     const counterTable = schema + ".counters";
//     const categoryTable = schema + ".categories";
//     const departmentTable = schema + ".departments";

//     // IMPORTANT:
//     // SQL string escape should be ''
//     const safeOrderId = String(order_id).trim().replaceAll("'", "''");

//     // =====================================================
//     // GET ORDER + CHECK SUPPLIER ACCEPTANCE
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,
//         o.order_date,
//         o.supplier_id,

//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.address AS shop_address,
//         sh.city,
//         sh.state,
//         sh.phone AS shop_phone,

//         oi.row_id AS order_item_id,
//         oi.quantity,
//         oi.item_status,
//         oi.counter_id,

//         sw.row_id AS sweet_id,

//         COALESCE(
//           sw.sweet_name,
//           'Unknown Sweet'
//         ) AS sweet_name,

//         COALESCE(
//           sw.unit,
//           '-'
//         ) AS unit,

//         c.row_id AS counter_id,

//         COALESCE(
//           c.counter_name,
//           'Default Counter'
//         ) AS counter_name,

//         c.location AS counter_location,

//         cat.row_id AS category_id,

//         COALESCE(
//           cat.category_name,
//           'Others'
//         ) AS category_name,

//         d.row_id AS department_id,

//         COALESCE(
//           d.department_name,
//           'Others'
//         ) AS department_name

//       FROM ${orderTable} o

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${departmentTable} d
//         ON d.row_id = cat.department_id

//       WHERE o.row_id = '${safeOrderId}'
//       AND o.order_status = 'ACCEPTED'

//       ORDER BY
//         d.department_name ASC,
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     const data = result.data || [];

//     // =====================================================
//     // SUPPLIER HAS NOT ACCEPTED
//     // =====================================================

//     if (data.length === 0) {
//       const orderCheck = await db_query.customQuery(`
//         SELECT
//           row_id,
//           order_status
//         FROM ${orderTable}
//         WHERE row_id = '${safeOrderId}'
//       `);

//       const orderData = orderCheck.data || [];

//       if (orderData.length === 0) {
//         return res.status(404).send("Order not found");
//       }

//       if (orderData[0].order_status !== "ACCEPTED") {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Department slip is not available. Supplier must accept the order first.",
//         });
//       }

//       return res.status(404).send("No department items found");
//     }

//     // =====================================================
//     // ORDER
//     // =====================================================

//     const order = data[0];

//     const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(6, "0")}`;

//     // =====================================================
//     // DEPARTMENT GROUPING
//     // =====================================================

//     const departmentGrouped = {};

//     data.forEach((item) => {
//       const departmentId = item.department_id || "NO_DEPARTMENT";

//       const departmentName = item.department_name || "Others";

//       if (!departmentGrouped[departmentId]) {
//         departmentGrouped[departmentId] = {
//           department_name: departmentName,
//           items: [],
//         };
//       }

//       departmentGrouped[departmentId].items.push(item);
//     });

//     // =====================================================
//     // THERMAL PDF SETTINGS
//     // =====================================================

//     /*
//       80mm thermal printer

//       1mm = 2.83465 PDF points

//       80mm = approximately 226.77 points
//     */

//     const PAPER_WIDTH = 226.77;

//     const SIDE_MARGIN = 8;

//     const CONTENT_WIDTH = PAPER_WIDTH - SIDE_MARGIN * 2;

//     const ROW_HEIGHT = 18;

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "./public/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "DepartmentSlips");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `DepartmentSlip_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     // =====================================================
//     // CALCULATE FIRST PAGE HEIGHT
//     // =====================================================

//     const departments = Object.values(departmentGrouped);

//     function calculatePageHeight(department) {
//       const itemCount = department.items.length;

//       /*
//         Header
//         Logo
//         Department
//         Order details
//         Table header
//         Items
//         Total
//         Footer
//       */

//       const headerHeight = 155;

//       const tableHeight = ROW_HEIGHT + itemCount * ROW_HEIGHT;

//       const totalHeight = 25;

//       const footerHeight = 30;

//       return headerHeight + tableHeight + totalHeight + footerHeight;
//     }

//     // =====================================================
//     // CREATE THERMAL PDF
//     // =====================================================

//     const firstPageHeight = calculatePageHeight(departments[0]);

//     const doc = new PDFDocument({
//       size: [PAPER_WIDTH, firstPageHeight],

//       margins: {
//         top: 8,
//         bottom: 8,
//         left: SIDE_MARGIN,
//         right: SIDE_MARGIN,
//       },

//       autoFirstPage: true,
//     });

//     const writeStream = fs.createWriteStream(filePath);

//     doc.pipe(writeStream);

//     // =====================================================
//     // ROUND LOGO FUNCTION
//     // =====================================================

//     function drawRoundLogo() {
//       const logoPath = "./public/uploads/logo.png";

//       if (!fs.existsSync(logoPath)) {
//         console.log("Logo not found:", logoPath);

//         return;
//       }

//       const logoSize = 42;

//       const x = (PAPER_WIDTH - logoSize) / 2;

//       const y = 8;

//       doc.save();

//       // Circular clipping
//       doc.circle(x + logoSize / 2, y + logoSize / 2, logoSize / 2);

//       doc.clip();

//       doc.image(logoPath, x, y, {
//         width: logoSize,
//         height: logoSize,
//       });

//       doc.restore();

//       // Circular border
//       doc
//         .circle(x + logoSize / 2, y + logoSize / 2, logoSize / 2)
//         .lineWidth(0.5)
//         .stroke();

//       doc.y = y + logoSize + 5;
//     }

//     // =====================================================
//     // DEPARTMENT PAGES
//     // =====================================================

//     departments.forEach((department, departmentIndex) => {
//       // =================================================
//       // NEW DEPARTMENT PAGE
//       // =================================================

//       if (departmentIndex > 0) {
//         const pageHeight = calculatePageHeight(department);

//         doc.addPage({
//           size: [PAPER_WIDTH, pageHeight],

//           margins: {
//             top: 8,
//             bottom: 8,
//             left: SIDE_MARGIN,
//             right: SIDE_MARGIN,
//           },
//         });
//       }

//       // =================================================
//       // LOGO
//       // =================================================

//       drawRoundLogo();

//       // =================================================
//       // TITLE
//       // =================================================

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(13)
//         .fillColor("#000000")
//         .text("DEPARTMENT SLIP", {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc.moveDown(0.2);

//       // =================================================
//       // DEPARTMENT
//       // =================================================

//       doc.font("Helvetica-Bold").fontSize(11).text(department.department_name, {
//         width: CONTENT_WIDTH,
//         align: "center",
//       });

//       doc.moveDown(0.5);

//       // =================================================
//       // SEPARATOR
//       // =================================================

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.4);

//       // =================================================
//       // ORDER INFO
//       // =================================================

//       doc.font("Helvetica").fontSize(8.5);

//       doc.text(`Order: ${orderDisplayId}`);

//       doc.text(`Status: ${order.order_status}`);

//       doc.text(
//         `Date: ${
//           order.order_date
//             ? new Date(order.order_date).toLocaleDateString("en-IN")
//             : "-"
//         }`,
//       );

//       doc.text(`Shop: ${order.shop_name || "-"}`);

//       if (order.shop_phone) {
//         doc.text(`Phone: ${order.shop_phone}`);
//       }

//       doc.moveDown(0.5);

//       // =================================================
//       // SEPARATOR
//       // =================================================

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.5);

//       // =================================================
//       // TABLE HEADER
//       // =================================================

//       const counterWidth = 60;
//       const categoryWidth = 52;
//       const sweetWidth = 75;
//       const qtyWidth = 30;

//       const tableWidth = counterWidth + categoryWidth + sweetWidth + qtyWidth;

//       let y = doc.y;

//       doc.font("Helvetica-Bold").fontSize(7.5);

//       // Header background
//       doc.rect(SIDE_MARGIN, y, tableWidth, ROW_HEIGHT).fill("#eeeeee");

//       doc.fillColor("#000000");

//       // Counter
//       doc.text("Counter", SIDE_MARGIN + 2, y + 5, {
//         width: counterWidth - 4,
//       });

//       // Category
//       doc.text("Category", SIDE_MARGIN + counterWidth + 2, y + 5, {
//         width: categoryWidth - 4,
//       });

//       // Sweet
//       doc.text("Sweet", SIDE_MARGIN + counterWidth + categoryWidth + 2, y + 5, {
//         width: sweetWidth - 4,
//       });

//       // Qty
//       doc.text(
//         "Qty",
//         SIDE_MARGIN + counterWidth + categoryWidth + sweetWidth,
//         y + 5,
//         {
//           width: qtyWidth,
//           align: "center",
//         },
//       );

//       y += ROW_HEIGHT;

//       // =================================================
//       // ITEMS
//       // =================================================

//       let total = 0;

//       department.items.forEach((item, index) => {
//         const qty = Number(item.quantity || 0);

//         total += qty;

//         // Alternating row
//         if (index % 2 === 0) {
//           doc.rect(SIDE_MARGIN, y, tableWidth, ROW_HEIGHT).fill("#fafafa");
//         }

//         doc.fillColor("#000000").font("Helvetica").fontSize(7);

//         // Counter
//         doc.text(item.counter_name || "-", SIDE_MARGIN + 2, y + 5, {
//           width: counterWidth - 4,
//           ellipsis: true,
//         });

//         // Category
//         doc.text(
//           item.category_name || "-",
//           SIDE_MARGIN + counterWidth + 2,
//           y + 5,
//           {
//             width: categoryWidth - 4,
//             ellipsis: true,
//           },
//         );

//         // Sweet
//         doc.text(
//           item.sweet_name || "-",
//           SIDE_MARGIN + counterWidth + categoryWidth + 2,
//           y + 5,
//           {
//             width: sweetWidth - 4,
//             ellipsis: true,
//           },
//         );

//         // Quantity
//         doc.text(
//           `${qty}`,
//           SIDE_MARGIN + counterWidth + categoryWidth + sweetWidth,
//           y + 5,
//           {
//             width: qtyWidth,
//             align: "center",
//           },
//         );

//         y += ROW_HEIGHT;
//       });

//       // =================================================
//       // TOTAL
//       // =================================================

//       doc.rect(SIDE_MARGIN, y, tableWidth, ROW_HEIGHT).fill("#eeeeee");

//       doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8);

//       doc.text("TOTAL", SIDE_MARGIN + 2, y + 5, {
//         width: counterWidth + categoryWidth + sweetWidth - 5,
//         align: "right",
//       });

//       doc.text(
//         total.toString(),
//         SIDE_MARGIN + counterWidth + categoryWidth + sweetWidth,
//         y + 5,
//         {
//           width: qtyWidth,
//           align: "center",
//         },
//       );

//       y += ROW_HEIGHT;

//       // =================================================
//       // FOOTER
//       // =================================================

//       doc.y = y + 12;

//       doc
//         .font("Helvetica")
//         .fontSize(7)
//         .fillColor("#555555")
//         .text("Department Production Slip", {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc.moveDown(0.2);

//       doc.text("System Generated", {
//         width: CONTENT_WIDTH,
//         align: "center",
//       });

//       doc.fillColor("#000000");
//     });

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     // =====================================================
//     // RESPONSE AFTER FILE CREATED
//     // =====================================================

//     writeStream.on("finish", () => {
//       const fileUrl = `/public/uploads/DepartmentSlips/${fileName}`;

//       const serverUrl = "https://api.joswee.cloud";

//       return libFunc.sendResponse(res, {
//         status: 0,
//         msg: "Department slip generated successfully",
//         filePath: serverUrl + fileUrl,
//       });
//     });

//     writeStream.on("error", (error) => {
//       console.log("Department PDF write error:", error);

//       if (!res.headersSent) {
//         return res.status(500).send("Error writing department slip PDF");
//       }
//     });
//   } catch (error) {
//     console.log("downloadDepartmentSlipPDF error:", error);

//     if (!res.headersSent) {
//       return res.status(500).send("Error generating department slip");
//     }
//   }
// }

// old
// async function downloadDepartmentSlipPDF(req, res) {
//   try {
//     const { order_id } = req.data || {};

//     if (!order_id) {
//       return res.status(400).send("Order ID required");
//     }

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const shopTable = schema + ".shops";
//     const sweetTable = schema + ".sweets";
//     const counterTable = schema + ".counters";
//     const categoryTable = schema + ".categories";
//     const departmentTable = schema + ".departments";

//     const safeOrderId = String(order_id).trim().replaceAll("'", "''");

//     // =====================================================
//     // GET ORDER + CHECK SUPPLIER ACCEPTANCE
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,
//         o.order_date,
//         o.supplier_id,

//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.address AS shop_address,
//         sh.city,
//         sh.state,
//         sh.phone AS shop_phone,

//         oi.row_id AS order_item_id,
//         oi.quantity,
//         oi.item_status,
//         oi.counter_id,

//         sw.row_id AS sweet_id,

//         COALESCE(
//           sw.sweet_name,
//           'Unknown Sweet'
//         ) AS sweet_name,

//         COALESCE(
//           sw.unit,
//           '-'
//         ) AS unit,

//         c.row_id AS counter_id,

//         COALESCE(
//           c.counter_name,
//           'Default Counter'
//         ) AS counter_name,

//         c.location AS counter_location,

//         cat.row_id AS category_id,

//         COALESCE(
//           cat.category_name,
//           'Others'
//         ) AS category_name,

//         d.row_id AS department_id,

//         COALESCE(
//           d.department_name,
//           'Others'
//         ) AS department_name

//       FROM ${orderTable} o

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${counterTable} c
//         ON c.row_id = oi.counter_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${departmentTable} d
//         ON d.row_id = cat.department_id

//       WHERE
//         o.row_id = '${safeOrderId}'
//         AND o.order_status IN ('ACCEPTED', 'PARTIAL', 'DISPATCHED', 'DELIVERED')

//       ORDER BY
//         d.department_name ASC,
//         c.counter_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     const data = result.data || [];

//     // =====================================================
//     // SUPPLIER HAS NOT ACCEPTED
//     // =====================================================

//     if (data.length === 0) {
//       const orderCheck = await db_query.customQuery(`
//         SELECT
//           row_id,
//           order_status
//         FROM ${orderTable}
//         WHERE row_id = '${safeOrderId}'
//       `);

//       const orderData = orderCheck.data || [];

//       if (orderData.length === 0) {
//         return res.status(404).send("Order not found");
//       }

//       console.log("orderData[0].order_status", orderData[0].order_status);

//       if (
//         !["ACCEPTED", "PARTIAL", "DISPATCHED", "DELIVERED"].includes(
//           orderData[0].order_status,
//         )
//       ) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Department slip is not available. Supplier must accept the order first.",
//         });
//       }

//       return res.status(404).send("No department items found");
//     }

//     const order = data[0];

//     // =====================================================
//     // DISPLAY ORDER ID
//     // =====================================================

//     const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(6, "0")}`;

//     // =====================================================
//     // GROUP DATA BY DEPARTMENT
//     // =====================================================

//     const departmentGrouped = {};

//     data.forEach((item) => {
//       const departmentId = item.department_id || "NO_DEPARTMENT";

//       const departmentName = item.department_name || "Others";

//       if (!departmentGrouped[departmentId]) {
//         departmentGrouped[departmentId] = {
//           department_name: departmentName,
//           items: [],
//         };
//       }

//       departmentGrouped[departmentId].items.push(item);
//     });

//     const departments = Object.values(departmentGrouped);

//     // =====================================================
//     // THERMAL PAPER SETTINGS
//     // =====================================================

//     // 80mm thermal paper
//     const PAPER_WIDTH = 226.77;

//     const SIDE_MARGIN = 8;

//     const CONTENT_WIDTH = PAPER_WIDTH - SIDE_MARGIN * 2;

//     // =====================================================
//     // TABLE WIDTHS
//     // =====================================================

//     const COUNTER_WIDTH = 55;
//     const CATEGORY_WIDTH = 48;
//     const SWEET_WIDTH = 82;
//     const QTY_WIDTH = 25;

//     const TABLE_WIDTH =
//       COUNTER_WIDTH + CATEGORY_WIDTH + SWEET_WIDTH + QTY_WIDTH;

//     const ROW_HEIGHT = 17;

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "/home/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "DepartmentSlips");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `DepartmentSlip_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     // =====================================================
//     // PAGE HEIGHT
//     // =====================================================

//     /*
//       Thermal printers use roll paper.

//       We calculate the height according to
//       the number of rows.

//       If there are too many rows, we split
//       the department into multiple pages.
//     */

//     const MAX_ROWS_PER_PAGE = 28;

//     function splitItems(items) {
//       const pages = [];

//       for (let i = 0; i < items.length; i += MAX_ROWS_PER_PAGE) {
//         pages.push(items.slice(i, i + MAX_ROWS_PER_PAGE));
//       }

//       return pages;
//     }

//     // =====================================================
//     // ROUND LOGO
//     // =====================================================

//     const LOGO_PATH = "/home/uploads/ShopMedia/1789809020026_logo.jpg";

//     function drawRoundLogo(doc) {
//       if (!fs.existsSync(LOGO_PATH)) {
//         return;
//       }

//       const logoSize = 38;

//       const x = (PAPER_WIDTH - logoSize) / 2;

//       const y = 6;

//       doc.save();

//       doc.circle(x + logoSize / 2, y + logoSize / 2, logoSize / 2).clip();

//       doc.image(LOGO_PATH, x, y, {
//         width: logoSize,
//         height: logoSize,
//       });

//       doc.restore();

//       // Small circular outline
//       doc
//         .circle(x + logoSize / 2, y + logoSize / 2, logoSize / 2)
//         .lineWidth(0.5)
//         .stroke();

//       doc.y = y + logoSize + 4;
//     }

//     // =====================================================
//     // CALCULATE PAGE HEIGHT
//     // =====================================================

//     function calculatePageHeight(itemCount) {
//       /*
//         Logo                  48
//         Title                 18
//         Department            16
//         Separator              8
//         Order information     55
//         Separator              8
//         Table header          17
//         Items                 dynamic
//         Total                 20
//         Footer                25
//         Bottom margin         10
//       */

//       return (
//         48 + 18 + 16 + 8 + 55 + 8 + 17 + itemCount * ROW_HEIGHT + 20 + 25 + 10
//       );
//     }

//     // =====================================================
//     // FIRST PAGE
//     // =====================================================

//     const firstDepartment = departments[0];

//     const firstPages = splitItems(firstDepartment.items);

//     const firstPageHeight = calculatePageHeight(firstPages[0].length);

//     // =====================================================
//     // CREATE PDF
//     // =====================================================

//     const doc = new PDFDocument({
//       size: [PAPER_WIDTH, firstPageHeight],

//       margins: {
//         top: 6,
//         bottom: 6,
//         left: SIDE_MARGIN,
//         right: SIDE_MARGIN,
//       },

//       autoFirstPage: true,
//     });

//     const writeStream = fs.createWriteStream(filePath);

//     doc.pipe(writeStream);

//     // =====================================================
//     // DRAW DEPARTMENT HEADER
//     // =====================================================

//     function drawHeader(department, isContinuation = false) {
//       // -----------------------------------------------
//       // LOGO
//       // -----------------------------------------------

//       drawRoundLogo(doc);

//       // -----------------------------------------------
//       // TITLE
//       // -----------------------------------------------

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(11)
//         .fillColor("#000000")
//         .text(
//           isContinuation ? "DEPARTMENT SLIP - CONTINUED" : "DEPARTMENT SLIP",
//           {
//             width: CONTENT_WIDTH,
//             align: "center",
//             lineBreak: false,
//           },
//         );

//       doc.moveDown(0.1);

//       // -----------------------------------------------
//       // DEPARTMENT
//       // -----------------------------------------------

//       doc.font("Helvetica-Bold").fontSize(9).text(department.department_name, {
//         width: CONTENT_WIDTH,
//         align: "center",
//       });

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // TOP SEPARATOR
//       // -----------------------------------------------

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // ORDER INFO
//       // -----------------------------------------------

//       doc.font("Helvetica").fontSize(7.5);

//       doc.text(`Order : ${orderDisplayId}`);

//       doc.text(`Shop  : ${order.shop_name || "-"}`);

//       doc.text(
//         `Date  : ${
//           order.order_date
//             ? new Date(order.order_date).toLocaleDateString("en-IN")
//             : "-"
//         }`,
//       );

//       doc.text(`Status: ${order.order_status}`);

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // SECOND SEPARATOR
//       // -----------------------------------------------

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.35);
//     }

//     // =====================================================
//     // DRAW TABLE HEADER
//     // =====================================================

//     function drawTableHeader() {
//       const y = doc.y;

//       doc.font("Helvetica-Bold").fontSize(7).fillColor("#000000");

//       // Header line
//       doc
//         .moveTo(SIDE_MARGIN, y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, y)
//         .lineWidth(0.5)
//         .stroke();

//       doc.text("COUNTER", SIDE_MARGIN, y + 3, {
//         width: COUNTER_WIDTH,
//         align: "left",
//       });

//       doc.text("CATEGORY", SIDE_MARGIN + COUNTER_WIDTH, y + 3, {
//         width: CATEGORY_WIDTH,
//         align: "left",
//       });

//       doc.text("SWEET", SIDE_MARGIN + COUNTER_WIDTH + CATEGORY_WIDTH, y + 3, {
//         width: SWEET_WIDTH,
//         align: "left",
//       });

//       doc.text(
//         "QTY",
//         SIDE_MARGIN + COUNTER_WIDTH + CATEGORY_WIDTH + SWEET_WIDTH,
//         y + 3,
//         {
//           width: QTY_WIDTH,
//           align: "center",
//         },
//       );

//       doc.y = y + ROW_HEIGHT;

//       // Bottom line
//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.5)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW ITEM
//     // =====================================================

//     function drawItem(item) {
//       const y = doc.y;

//       const qty = Number(item.quantity || 0);

//       doc.font("Helvetica").fontSize(7).fillColor("#000000");

//       // Counter
//       doc.text(item.counter_name || "-", SIDE_MARGIN, y + 3, {
//         width: COUNTER_WIDTH - 2,
//         ellipsis: true,
//       });

//       // Category
//       doc.text(item.category_name || "-", SIDE_MARGIN + COUNTER_WIDTH, y + 3, {
//         width: CATEGORY_WIDTH - 2,
//         ellipsis: true,
//       });

//       // Sweet
//       doc.text(
//         item.sweet_name || "-",
//         SIDE_MARGIN + COUNTER_WIDTH + CATEGORY_WIDTH,
//         y + 3,
//         {
//           width: SWEET_WIDTH - 2,
//           ellipsis: true,
//         },
//       );

//       // Quantity
//       const quantityText =
//         item.unit && item.unit !== "-" ? `${qty} ${item.unit}` : `${qty}`;

//       doc.text(
//         quantityText,
//         SIDE_MARGIN + COUNTER_WIDTH + CATEGORY_WIDTH + SWEET_WIDTH,
//         y + 3,
//         {
//           width: QTY_WIDTH,
//           align: "center",
//           ellipsis: true,
//         },
//       );

//       doc.y = y + ROW_HEIGHT;

//       // Row separator
//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.25)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW TOTAL
//     // =====================================================

//     function drawTotal(total) {
//       const y = doc.y;

//       doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");

//       doc.text("TOTAL", SIDE_MARGIN, y + 4, {
//         width: COUNTER_WIDTH + CATEGORY_WIDTH + SWEET_WIDTH,
//         align: "right",
//       });

//       doc.text(
//         String(total),
//         SIDE_MARGIN + COUNTER_WIDTH + CATEGORY_WIDTH + SWEET_WIDTH,
//         y + 4,
//         {
//           width: QTY_WIDTH,
//           align: "center",
//         },
//       );

//       doc.y = y + 20;

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.7)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW FOOTER
//     // =====================================================

//     function drawFooter() {
//       doc.moveDown(0.5);

//       doc
//         .font("Helvetica")
//         .fontSize(6.5)
//         .fillColor("#555555")
//         .text("Department Production Slip", {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc.text("System Generated", {
//         width: CONTENT_WIDTH,
//         align: "center",
//       });

//       doc.fillColor("#000000");
//     }

//     // =====================================================
//     // PROCESS DEPARTMENTS
//     // =====================================================

//     departments.forEach((department, departmentIndex) => {
//       const departmentPages = splitItems(department.items);

//       departmentPages.forEach((pageItems, pageIndex) => {
//         // -----------------------------------------
//         // NEW PAGE
//         // -----------------------------------------

//         if (departmentIndex !== 0 || pageIndex !== 0) {
//           const pageHeight = calculatePageHeight(pageItems.length);

//           doc.addPage({
//             size: [PAPER_WIDTH, pageHeight],

//             margins: {
//               top: 6,
//               bottom: 6,
//               left: SIDE_MARGIN,
//               right: SIDE_MARGIN,
//             },
//           });
//         }

//         // -----------------------------------------
//         // HEADER
//         // -----------------------------------------

//         drawHeader(department, pageIndex > 0);

//         // -----------------------------------------
//         // TABLE HEADER
//         // -----------------------------------------

//         drawTableHeader();

//         // -----------------------------------------
//         // ITEMS
//         // -----------------------------------------

//         let pageTotal = 0;

//         pageItems.forEach((item) => {
//           pageTotal += Number(item.quantity || 0);

//           drawItem(item);
//         });

//         // -----------------------------------------
//         // TOTAL
//         // -----------------------------------------

//         /*
//               Only show final total on the last
//               page of that department.

//               On continuation pages show
//               "Page Total".
//             */

//         if (pageIndex === departmentPages.length - 1) {
//           const departmentTotal = department.items.reduce(
//             (sum, item) => sum + Number(item.quantity || 0),
//             0,
//           );

//           drawTotal(departmentTotal);
//         } else {
//           const y = doc.y;

//           doc
//             .font("Helvetica-Bold")
//             .fontSize(7.5)
//             .text(`PAGE TOTAL: ${pageTotal}`, SIDE_MARGIN, y + 4, {
//               width: TABLE_WIDTH,
//               align: "right",
//             });

//           doc.y = y + 20;

//           doc
//             .moveTo(SIDE_MARGIN, doc.y)
//             .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//             .lineWidth(0.5)
//             .stroke();
//         }

//         // -----------------------------------------
//         // FOOTER
//         // -----------------------------------------

//         drawFooter();
//       });
//     });

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     // =====================================================
//     // SEND RESPONSE AFTER PDF CREATED
//     // =====================================================

//     writeStream.on("finish", () => {
//       const fileUrl = `/uploads/DepartmentSlips/${fileName}`;

//       const serverUrl = "https://api.joswee.cloud";

//       return libFunc.sendResponse(res, {
//         status: 0,
//         msg: "Department slip generated successfully",
//         filePath: serverUrl + fileUrl,
//       });
//     });

//     writeStream.on("error", (error) => {
//       console.log("Department PDF write error:", error);

//       if (!res.headersSent) {
//         return res.status(500).send("Error writing department slip");
//       }
//     });
//   } catch (error) {
//     console.log("downloadDepartmentSlipPDF error:", error);

//     if (!res.headersSent) {
//       return res.status(500).send("Error generating department slip");
//     }
//   }
// }

////// test

// async function downloadDepartmentSlipPDF(req, res) {
//   try {
//     const { order_id } = req.data || {};

//     if (!order_id) {
//       return res.status(400).send("Order ID required");
//     }

//     const orderTable = schema + ".orders";
//     const itemTable = schema + ".order_items";
//     const shopTable = schema + ".shops";
//     const sweetTable = schema + ".sweets";
//     const categoryTable = schema + ".categories";
//     const departmentTable = schema + ".departments";

//     const safeOrderId = String(order_id).trim().replaceAll("'", "''");

//     // =====================================================
//     // GET ORDER + CHECK SUPPLIER ACCEPTANCE
//     // =====================================================

//     const result = await db_query.customQuery(`
//       SELECT

//         o.id AS order_serial_id,
//         o.row_id AS order_id,
//         o.order_status,
//         o.order_date,
//         o.supplier_id,

//         sh.row_id AS shop_id,
//         sh.shop_name,
//         sh.address AS shop_address,
//         sh.city,
//         sh.state,
//         sh.phone AS shop_phone,

//         oi.row_id AS order_item_id,
//         oi.quantity,
//         oi.item_status,
//         oi.counter_id,

//         sw.row_id AS sweet_id,
//         sw.hindi_sweets_name,

//         COALESCE(
//           sw.sweet_name,
//           'Unknown Sweet'
//         ) AS sweet_name,

//         COALESCE(
//           sw.unit,
//           '-'
//         ) AS unit,

//         cat.row_id AS category_id,

//         COALESCE(
//           cat.category_name,
//           'Others'
//         ) AS category_name,

//         d.row_id AS department_id,

//         COALESCE(
//           d.department_name,
//           'Others'
//         ) AS department_name

//       FROM ${orderTable} o

//       LEFT JOIN ${shopTable} sh
//         ON sh.row_id = o.shop_id

//       LEFT JOIN ${itemTable} oi
//         ON oi.order_id = o.row_id

//       LEFT JOIN ${sweetTable} sw
//         ON sw.row_id = oi.sweet_id

//       LEFT JOIN ${categoryTable} cat
//         ON cat.row_id = sw.category_id

//       LEFT JOIN ${departmentTable} d
//         ON d.row_id = cat.department_id

//       WHERE
//         o.row_id = '${safeOrderId}'
//         AND o.order_status IN (
//           'ACCEPTED',
//           'PARTIAL',
//           'DISPATCHED',
//           'DELIVERED'
//         )

//       ORDER BY
//         d.department_name ASC,
//         cat.category_name ASC,
//         sw.sweet_name ASC
//     `);

//     const data = result.data || [];

//     // =====================================================
//     // SUPPLIER HAS NOT ACCEPTED
//     // =====================================================

//     if (data.length === 0) {
//       const orderCheck = await db_query.customQuery(`
//         SELECT
//           row_id,
//           order_status
//         FROM ${orderTable}
//         WHERE row_id = '${safeOrderId}'
//       `);

//       const orderData = orderCheck.data || [];

//       if (orderData.length === 0) {
//         return res.status(404).send("Order not found");
//       }

//       console.log("orderData[0].order_status", orderData[0].order_status);

//       if (
//         !["ACCEPTED", "PARTIAL", "DISPATCHED", "DELIVERED"].includes(
//           orderData[0].order_status,
//         )
//       ) {
//         return libFunc.sendResponse(res, {
//           status: 1,
//           msg: "Department slip is not available. Supplier must accept the order first.",
//         });
//       }

//       return res.status(404).send("No department items found");
//     }

//     const order = data[0];

//     // =====================================================
//     // DISPLAY ORDER ID
//     // =====================================================

//     const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(6, "0")}`;

//     // =====================================================
//     // GROUP DATA BY DEPARTMENT
//     // =====================================================

//     const departmentGrouped = {};

//     data.forEach((item) => {
//       const departmentId = item.department_id || "NO_DEPARTMENT";

//       const departmentName = item.department_name || "Others";

//       if (!departmentGrouped[departmentId]) {
//         departmentGrouped[departmentId] = {
//           department_name: departmentName,
//           items: [],
//         };
//       }

//       departmentGrouped[departmentId].items.push(item);
//     });

//     const departments = Object.values(departmentGrouped);

//     // =====================================================
//     // THERMAL PAPER SETTINGS
//     // =====================================================

//     // 80mm thermal paper
//     const PAPER_WIDTH = 226.77;

//     const SIDE_MARGIN = 8;

//     const CONTENT_WIDTH = PAPER_WIDTH - SIDE_MARGIN * 2;

//     // =====================================================
//     // TABLE WIDTHS
//     // =====================================================

//     // Counter removed
//     const CATEGORY_WIDTH = 65;
//     const SWEET_WIDTH = 112;
//     const QTY_WIDTH = 41;

//     const TABLE_WIDTH = CATEGORY_WIDTH + SWEET_WIDTH + QTY_WIDTH;

//     const ROW_HEIGHT = 17;

//     // =====================================================
//     // FILE SETUP
//     // =====================================================

//     const BASE_UPLOAD_PATH = "/home/uploads";

//     const folder = path.join(BASE_UPLOAD_PATH, "DepartmentSlips");

//     if (!fs.existsSync(folder)) {
//       fs.mkdirSync(folder, {
//         recursive: true,
//       });
//     }

//     const fileName = `DepartmentSlip_${Date.now()}.pdf`;

//     const filePath = path.join(folder, fileName);

//     // =====================================================
//     // PAGE SETTINGS
//     // =====================================================

//     const MAX_ROWS_PER_PAGE = 28;

//     function splitItems(items) {
//       const pages = [];

//       for (let i = 0; i < items.length; i += MAX_ROWS_PER_PAGE) {
//         pages.push(items.slice(i, i + MAX_ROWS_PER_PAGE));
//       }

//       return pages;
//     }

//     // =====================================================
//     // CALCULATE PAGE HEIGHT
//     // =====================================================

//     function calculatePageHeight(itemCount, isFinalDepartmentPage = true) {
//       /*
//         Jodhpur Sweets         22
//         Department             16
//         Separator               8
//         Order + Shop + Date    35
//         Separator               8
//         Table Header           17
//         Items                  dynamic
//         Total                  20
//         Footer                 25
//         Cut Line               28
//         Bottom Margin          10
//       */

//       const CUTTING_SPACE = isFinalDepartmentPage ? 28 : 0;

//       return (
//         22 +
//         16 +
//         8 +
//         35 +
//         8 +
//         17 +
//         itemCount * ROW_HEIGHT +
//         20 +
//         25 +
//         CUTTING_SPACE +
//         10
//       );
//     }

//     // =====================================================
//     // FIRST PAGE
//     // =====================================================

//     const firstDepartment = departments[0];

//     const firstPages = splitItems(firstDepartment.items);

//     const firstPageIsFinal = firstPages.length === 1;

//     const firstPageHeight = calculatePageHeight(
//       firstPages[0].length,
//       firstPageIsFinal,
//     );

//     // =====================================================
//     // CREATE PDF
//     // =====================================================

//     const doc = new PDFDocument({
//       size: [PAPER_WIDTH, firstPageHeight],

//       margins: {
//         top: 6,
//         bottom: 6,
//         left: SIDE_MARGIN,
//         right: SIDE_MARGIN,
//       },

//       autoFirstPage: true,
//     });

//     const writeStream = fs.createWriteStream(filePath);

//     doc.pipe(writeStream);

//     // =====================================================
//     // DRAW HEADER
//     // =====================================================

//     function drawHeader(department, isContinuation = false) {
//       // -----------------------------------------------
//       // BRAND NAME
//       // -----------------------------------------------

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(12)
//         .fillColor("#000000")
//         .text("JODHPUR SWEETS", {
//           width: CONTENT_WIDTH,
//           align: "center",
//           lineBreak: false,
//         });

//       doc.moveDown(0.15);

//       // -----------------------------------------------
//       // DEPARTMENT NAME
//       // -----------------------------------------------

//       doc.font("Helvetica-Bold").fontSize(9).text(department.department_name, {
//         width: CONTENT_WIDTH,
//         align: "center",
//       });

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // TOP SEPARATOR
//       // -----------------------------------------------

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // ORDER + SHOP
//       // -----------------------------------------------

//       doc.font("Helvetica").fontSize(7.5);

//       const orderShopText = `Order : ${orderDisplayId}    Shop : ${
//         order.shop_name || "-"
//       }`;

//       doc.text(orderShopText, SIDE_MARGIN, doc.y, {
//         width: CONTENT_WIDTH,
//         align: "left",
//         lineBreak: false,
//       });

//       doc.moveDown(0.2);

//       // -----------------------------------------------
//       // DATE
//       // -----------------------------------------------

//       doc.text(
//         `Date  : ${
//           order.order_date
//             ? new Date(order.order_date).toLocaleDateString("en-IN")
//             : "-"
//         }`,
//         {
//           width: CONTENT_WIDTH,
//           lineBreak: false,
//         },
//       );

//       doc.moveDown(0.35);

//       // -----------------------------------------------
//       // SECOND SEPARATOR
//       // -----------------------------------------------

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
//         .lineWidth(0.7)
//         .stroke();

//       doc.moveDown(0.35);
//     }

//     // =====================================================
//     // DRAW TABLE HEADER
//     // =====================================================

//     function drawTableHeader() {
//       const y = doc.y;

//       doc.font("Helvetica-Bold").fontSize(7).fillColor("#000000");

//       // Top line
//       doc
//         .moveTo(SIDE_MARGIN, y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, y)
//         .lineWidth(0.5)
//         .stroke();

//       // -----------------------------------------------
//       // CATEGORY
//       // -----------------------------------------------

//       doc.text("CATEGORY", SIDE_MARGIN, y + 3, {
//         width: CATEGORY_WIDTH,
//         align: "left",
//       });

//       // -----------------------------------------------
//       // SWEET
//       // -----------------------------------------------

//       doc.text("SWEET", SIDE_MARGIN + CATEGORY_WIDTH, y + 3, {
//         width: SWEET_WIDTH,
//         align: "left",
//       });

//       // -----------------------------------------------
//       // QTY
//       // -----------------------------------------------

//       doc.text("QTY", SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH, y + 3, {
//         width: QTY_WIDTH,
//         align: "center",
//       });

//       doc.y = y + ROW_HEIGHT;

//       // Bottom line
//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.5)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW ITEM
//     // =====================================================

//     function drawItem(item) {
//       const y = doc.y;

//       const qty = Number(item.quantity || 0);

//       doc.font("Helvetica").fontSize(7).fillColor("#000000");

//       // -----------------------------------------------
//       // CATEGORY
//       // -----------------------------------------------

//       doc.text(item.category_name || "-", SIDE_MARGIN, y + 3, {
//         width: CATEGORY_WIDTH - 2,
//         ellipsis: true,
//       });

//       // -----------------------------------------------
//       // SWEET
//       // -----------------------------------------------

//       doc.text(item.hindi_sweets_name || "-", SIDE_MARGIN + CATEGORY_WIDTH, y + 3, {
//         width: SWEET_WIDTH - 2,
//         ellipsis: true,
//       });

//       // -----------------------------------------------
//       // QUANTITY
//       // -----------------------------------------------

//       const quantityText =
//         item.unit && item.unit !== "-" ? `${qty} ${item.unit}` : `${qty}`;

//       doc.text(
//         quantityText,
//         SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH,
//         y + 3,
//         {
//           width: QTY_WIDTH,
//           align: "center",
//           ellipsis: true,
//         },
//       );

//       doc.y = y + ROW_HEIGHT;

//       // Row separator
//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.25)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW TOTAL
//     // =====================================================

//     function drawTotal(total) {
//       const y = doc.y;

//       doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");

//       doc.text("TOTAL", SIDE_MARGIN, y + 4, {
//         width: CATEGORY_WIDTH + SWEET_WIDTH,
//         align: "right",
//       });

//       doc.text(
//         String(total),
//         SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH,
//         y + 4,
//         {
//           width: QTY_WIDTH,
//           align: "center",
//         },
//       );

//       doc.y = y + 20;

//       doc
//         .moveTo(SIDE_MARGIN, doc.y)
//         .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//         .lineWidth(0.7)
//         .stroke();
//     }

//     // =====================================================
//     // DRAW FOOTER
//     // =====================================================

//     function drawFooter() {
//       doc.moveDown(0.5);

//       doc
//         .font("Helvetica")
//         .fontSize(6.5)
//         .fillColor("#555555")
//         .text("System Generated", {
//           width: CONTENT_WIDTH,
//           align: "center",
//         });

//       doc.fillColor("#000000");
//     }

//     // =====================================================
//     // DRAW CUTTING LINE
//     // =====================================================

//     function drawCuttingLine() {
//       doc.moveDown(0.5);

//       const y = doc.y + 4;

//       // -----------------------------------------------
//       // DASHED CUT LINE
//       // -----------------------------------------------

//       doc
//         .save()
//         .dash(3, {
//           space: 3,
//         })
//         .moveTo(SIDE_MARGIN, y)
//         .lineTo(PAPER_WIDTH - SIDE_MARGIN, y)
//         .lineWidth(0.8)
//         .stroke()
//         .undash()
//         .restore();

//       // -----------------------------------------------
//       // CUT HERE
//       // -----------------------------------------------

//       doc
//         .font("Helvetica-Bold")
//         .fontSize(7)
//         .fillColor("#000000")
//         .text("CUT HERE", SIDE_MARGIN, y - 4, {
//           width: CONTENT_WIDTH,
//           align: "center",
//           lineBreak: false,
//         });

//       doc.y = y + 14;
//     }

//     // =====================================================
//     // PROCESS DEPARTMENTS
//     // =====================================================

//     departments.forEach((department, departmentIndex) => {
//       const departmentPages = splitItems(department.items);

//       departmentPages.forEach((pageItems, pageIndex) => {
//         // -----------------------------------------
//         // FINAL PAGE CHECK
//         // -----------------------------------------

//         const isFinalDepartmentPage = pageIndex === departmentPages.length - 1;

//         // -----------------------------------------
//         // NEW PAGE
//         // -----------------------------------------

//         if (departmentIndex !== 0 || pageIndex !== 0) {
//           const pageHeight = calculatePageHeight(
//             pageItems.length,
//             isFinalDepartmentPage,
//           );

//           doc.addPage({
//             size: [PAPER_WIDTH, pageHeight],

//             margins: {
//               top: 6,
//               bottom: 6,
//               left: SIDE_MARGIN,
//               right: SIDE_MARGIN,
//             },
//           });
//         }

//         // -----------------------------------------
//         // HEADER
//         // -----------------------------------------

//         drawHeader(department, pageIndex > 0);

//         // -----------------------------------------
//         // TABLE HEADER
//         // -----------------------------------------

//         drawTableHeader();

//         // -----------------------------------------
//         // ITEMS
//         // -----------------------------------------

//         let pageTotal = 0;

//         pageItems.forEach((item) => {
//           pageTotal += Number(item.quantity || 0);

//           drawItem(item);
//         });

//         // -----------------------------------------
//         // TOTAL
//         // -----------------------------------------

//         if (isFinalDepartmentPage) {
//           const departmentTotal = department.items.reduce(
//             (sum, item) => sum + Number(item.quantity || 0),
//             0,
//           );

//           drawTotal(departmentTotal);
//         } else {
//           const y = doc.y;

//           doc
//             .font("Helvetica-Bold")
//             .fontSize(7.5)
//             .text(`PAGE TOTAL: ${pageTotal}`, SIDE_MARGIN, y + 4, {
//               width: TABLE_WIDTH,
//               align: "right",
//             });

//           doc.y = y + 20;

//           doc
//             .moveTo(SIDE_MARGIN, doc.y)
//             .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
//             .lineWidth(0.5)
//             .stroke();
//         }

//         // -----------------------------------------
//         // FOOTER
//         // -----------------------------------------

//         drawFooter();

//         // -----------------------------------------
//         // CUTTING LINE
//         // -----------------------------------------

//         if (isFinalDepartmentPage) {
//           drawCuttingLine();
//         }
//       });
//     });

//     // =====================================================
//     // END PDF
//     // =====================================================

//     doc.end();

//     // =====================================================
//     // SEND RESPONSE AFTER PDF CREATED
//     // =====================================================

//     writeStream.on("finish", () => {
//       const fileUrl = `/uploads/DepartmentSlips/${fileName}`;

//       const serverUrl = "https://api.joswee.cloud";

//       return libFunc.sendResponse(res, {
//         status: 0,
//         msg: "Department slip generated successfully",
//         filePath: serverUrl + fileUrl,
//       });
//     });

//     writeStream.on("error", (error) => {
//       console.log("Department PDF write error:", error);

//       if (!res.headersSent) {
//         return res.status(500).send("Error writing department slip");
//       }
//     });
//   } catch (error) {
//     console.log("downloadDepartmentSlipPDF error:", error);

//     if (!res.headersSent) {
//       return res.status(500).send("Error generating department slip");
//     }
//   }
// }

async function downloadDepartmentSlipPDF(req, res) {
  try {
    const { order_id } = req.data || {};

    if (!order_id) {
      return res.status(400).send("Order ID required");
    }

    const orderTable = schema + ".orders";
    const itemTable = schema + ".order_items";
    const shopTable = schema + ".shops";
    const sweetTable = schema + ".sweets";
    const categoryTable = schema + ".categories";
    const departmentTable = schema + ".departments";

    const safeOrderId = String(order_id).trim().replaceAll("'", "''");

    // =====================================================
    // GET ORDER + CHECK SUPPLIER ACCEPTANCE
    // =====================================================

    const result = await db_query.customQuery(`
      SELECT

        o.id AS order_serial_id,
        o.row_id AS order_id,
        o.order_status,
        o.order_date,
        o.supplier_id,

        sh.row_id AS shop_id,
        sh.shop_name,
        sh.address AS shop_address,
        sh.city,
        sh.state,
        sh.phone AS shop_phone,

        oi.row_id AS order_item_id,
        oi.order_unit,
        oi.quantity,
        oi.item_status,
        oi.counter_id,

        sw.row_id AS sweet_id,
        sw.hindi_sweets_name,

        COALESCE(
          sw.sweet_name,
          'Unknown Sweet'
        ) AS sweet_name,

        COALESCE(
          oi.order_unit,
          sw.unit,
          '-'
        ) AS unit,

        cat.row_id AS category_id,

        COALESCE(
          cat.category_name,
          'Others'
        ) AS category_name,

        d.row_id AS department_id,

        COALESCE(
          d.department_name,
          'Others'
        ) AS department_name

      FROM ${orderTable} o

      LEFT JOIN ${shopTable} sh
        ON sh.row_id = o.shop_id

      LEFT JOIN ${itemTable} oi
        ON oi.order_id = o.row_id

      LEFT JOIN ${sweetTable} sw
        ON sw.row_id = oi.sweet_id

      LEFT JOIN ${categoryTable} cat
        ON cat.row_id = sw.category_id

      LEFT JOIN ${departmentTable} d
        ON d.row_id = cat.department_id

      WHERE
        o.row_id = '${safeOrderId}'

        AND o.order_status IN (
          'ACCEPTED',
          'PARTIAL',
          'DISPATCHED',
          'DELIVERED'
        )

      ORDER BY
        d.department_name ASC,
        cat.category_name ASC,
        sw.sweet_name ASC
    `);

    const data = result.data || [];

    // =====================================================
    // SUPPLIER HAS NOT ACCEPTED
    // =====================================================

    if (data.length === 0) {
      const orderCheck = await db_query.customQuery(`
        SELECT
          row_id,
          order_status
        FROM ${orderTable}
        WHERE row_id = '${safeOrderId}'
      `);

      const orderData = orderCheck.data || [];

      if (orderData.length === 0) {
        return res.status(404).send("Order not found");
      }

      console.log("orderData[0].order_status", orderData[0].order_status);

      if (
        !["ACCEPTED", "PARTIAL", "DISPATCHED", "DELIVERED"].includes(
          orderData[0].order_status,
        )
      ) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Department slip is not available. Supplier must accept the order first.",
        });
      }

      return res.status(404).send("No department items found");
    }

    const order = data[0];

    // =====================================================
    // DISPLAY ORDER ID
    // =====================================================

    const orderDisplayId = `ORD-${String(order.order_serial_id).padStart(
      6,
      "0",
    )}`;

    // =====================================================
    // GROUP DATA BY DEPARTMENT
    // =====================================================

    const departmentGrouped = {};

    data.forEach((item) => {
      const departmentId = item.department_id || "NO_DEPARTMENT";

      const departmentName = item.department_name || "Others";

      if (!departmentGrouped[departmentId]) {
        departmentGrouped[departmentId] = {
          department_name: departmentName,
          items: [],
        };
      }

      departmentGrouped[departmentId].items.push(item);
    });

    const departments = Object.values(departmentGrouped);

    // =====================================================
    // THERMAL PAPER SETTINGS
    // =====================================================

    // 80mm thermal paper
    const PAPER_WIDTH = 226.77;

    const SIDE_MARGIN = 8;

    const CONTENT_WIDTH = PAPER_WIDTH - SIDE_MARGIN * 2;

    // =====================================================
    // TABLE WIDTHS
    // =====================================================

    const CATEGORY_WIDTH = 65;
    const SWEET_WIDTH = 112;
    const QTY_WIDTH = 41;

    const TABLE_WIDTH = CATEGORY_WIDTH + SWEET_WIDTH + QTY_WIDTH;

    const ROW_HEIGHT = 17;

    // =====================================================
    // HINDI FONT SETUP
    // =====================================================

    /*
      Project structure:

      STOCK_MANGMENTS/
        |
        |-- fonts/
        |     |-- NotoSansDevanagari-Regular.ttf
        |     |-- NotoSansDevanagari-Bold.ttf
        |
        |-- public/
              |-- lib/
                    |-- library.js

      process.cwd() = project root
    */

    const HINDI_FONT_REGULAR = path.join(
      process.cwd(),
      "fonts",
      "NotoSansDevanagari-Regular.ttf",
    );

    const HINDI_FONT_BOLD = path.join(
      process.cwd(),
      "fonts",
      "NotoSansDevanagari-Bold.ttf",
    );

    // Check Hindi regular font
    if (!fs.existsSync(HINDI_FONT_REGULAR)) {
      console.log("Hindi regular font not found:", HINDI_FONT_REGULAR);

      return res
        .status(500)
        .send(`Hindi regular font not found: ${HINDI_FONT_REGULAR}`);
    }

    // Check Hindi bold font
    if (!fs.existsSync(HINDI_FONT_BOLD)) {
      console.log("Hindi bold font not found:", HINDI_FONT_BOLD);

      return res
        .status(500)
        .send(`Hindi bold font not found: ${HINDI_FONT_BOLD}`);
    }

    // =====================================================
    // FILE SETUP
    // =====================================================

    const BASE_UPLOAD_PATH = "/home/uploads";

    const folder = path.join(BASE_UPLOAD_PATH, "DepartmentSlips");

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, {
        recursive: true,
      });
    }

    const fileName = `DepartmentSlip_${Date.now()}.pdf`;

    const filePath = path.join(folder, fileName);

    // =====================================================
    // PAGE SETTINGS
    // =====================================================

    const MAX_ROWS_PER_PAGE = 28;

    function splitItems(items) {
      const pages = [];

      for (let i = 0; i < items.length; i += MAX_ROWS_PER_PAGE) {
        pages.push(items.slice(i, i + MAX_ROWS_PER_PAGE));
      }

      return pages;
    }

    // =====================================================
    // CALCULATE PAGE HEIGHT
    // =====================================================

    function calculatePageHeight(itemCount, isFinalDepartmentPage = true) {
      /*
        Jodhpur Sweets       22
        Department           16
        Separator             8
        Order + Shop + Date  35
        Separator             8
        Table Header         17
        Items                dynamic
        Total                20
        Footer               25
        Cut Line             28
        Bottom Margin        10
      */

      const CUTTING_SPACE = isFinalDepartmentPage ? 28 : 0;

      return (
        52 +
        16 +
        8 +
        35 +
        8 +
        17 +
        itemCount * ROW_HEIGHT +
        20 +
        25 +
        CUTTING_SPACE +
        10
      );
    }

    // =====================================================
    // FIRST PAGE
    // =====================================================

    const firstDepartment = departments[0];

    const firstPages = splitItems(firstDepartment.items);

    const firstPageIsFinal = firstPages.length === 1;

    const firstPageHeight = calculatePageHeight(
      firstPages[0].length,
      firstPageIsFinal,
    );

    // =====================================================
    // CREATE PDF
    // =====================================================

    const doc = new PDFDocument({
      size: [PAPER_WIDTH, firstPageHeight],

      margins: {
        top: 6,
        bottom: 6,
        left: SIDE_MARGIN,
        right: SIDE_MARGIN,
      },

      autoFirstPage: true,
    });

    // =====================================================
    // REGISTER HINDI FONTS
    // =====================================================

    doc.registerFont("Hindi", HINDI_FONT_REGULAR);

    doc.registerFont("Hindi-Bold", HINDI_FONT_BOLD);

    // =====================================================
    // PDF STREAM
    // =====================================================

    const writeStream = fs.createWriteStream(filePath);

    doc.pipe(writeStream);

    // =====================================================
    // DRAW HEADER
    // =====================================================

    function drawHeader(department, isContinuation = false) {
      // -----------------------------------------------
      // BRAND NAME - ENGLISH
      // -----------------------------------------------

      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .fillColor("#000000")
        .text("JODHPUR SWEETS", {
          width: CONTENT_WIDTH,
          align: "center",
          lineBreak: false,
        });

      doc.moveDown(0.15);

      // =================================================
      // EXTRA TOP GAP BEFORE DEPARTMENT
      // =================================================

      doc.moveDown(0.7);

      // -----------------------------------------------
      // DEPARTMENT NAME - ENGLISH
      // -----------------------------------------------

      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#000000")
        .text(department.department_name, {
          width: CONTENT_WIDTH,
          align: "center",
        });

      doc.moveDown(0.5);

      // -----------------------------------------------
      // TOP SEPARATOR
      // -----------------------------------------------

      doc
        .moveTo(SIDE_MARGIN, doc.y)
        .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
        .lineWidth(0.7)
        .stroke();

      doc.moveDown(0.35);

      // -----------------------------------------------
      // ORDER + SHOP - ENGLISH
      // -----------------------------------------------

      doc.font("Helvetica").fontSize(7.5);

      const orderShopText = `Order : ${orderDisplayId}    Shop : ${
        order.shop_name || "-"
      }`;

      doc.text(orderShopText, SIDE_MARGIN, doc.y, {
        width: CONTENT_WIDTH,
        align: "left",
        lineBreak: false,
      });

      doc.moveDown(0.2);

      // -----------------------------------------------
      // DATE - ENGLISH
      // -----------------------------------------------

      doc.text(
        `Date  : ${
          order.order_date
            ? new Date(order.order_date).toLocaleDateString("en-IN")
            : "-"
        }`,
        {
          width: CONTENT_WIDTH,
          lineBreak: false,
        },
      );

      doc.moveDown(0.35);

      // -----------------------------------------------
      // SECOND SEPARATOR
      // -----------------------------------------------

      doc
        .moveTo(SIDE_MARGIN, doc.y)
        .lineTo(PAPER_WIDTH - SIDE_MARGIN, doc.y)
        .lineWidth(0.7)
        .stroke();

      doc.moveDown(0.35);
    }

    // =====================================================
    // DRAW TABLE HEADER
    // =====================================================

    function drawTableHeader() {
      const y = doc.y;

      // ENGLISH FONT
      doc.font("Helvetica-Bold").fontSize(7).fillColor("#000000");

      // -----------------------------------------------
      // TOP LINE
      // -----------------------------------------------

      doc
        .moveTo(SIDE_MARGIN, y)
        .lineTo(SIDE_MARGIN + TABLE_WIDTH, y)
        .lineWidth(0.5)
        .stroke();

      // -----------------------------------------------
      // CATEGORY
      // -----------------------------------------------

      doc.text("CATEGORY", SIDE_MARGIN, y + 3, {
        width: CATEGORY_WIDTH,
        align: "left",
      });

      // -----------------------------------------------
      // SWEET
      // -----------------------------------------------

      doc.text("SWEET", SIDE_MARGIN + CATEGORY_WIDTH, y + 3, {
        width: SWEET_WIDTH,
        align: "left",
      });

      // -----------------------------------------------
      // QTY
      // -----------------------------------------------

      doc.text("QTY", SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH, y + 3, {
        width: QTY_WIDTH,
        align: "center",
      });

      doc.y = y + ROW_HEIGHT;

      // -----------------------------------------------
      // BOTTOM LINE
      // -----------------------------------------------

      doc
        .moveTo(SIDE_MARGIN, doc.y)
        .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
        .lineWidth(0.5)
        .stroke();
    }

    // =====================================================
    // DRAW ITEM
    // =====================================================

    function drawItem(item) {
      const y = doc.y;

      const qty = Number(item.quantity || 0);

      // ==========================================
      // CATEGORY - ENGLISH
      // ==========================================

      doc.font("Helvetica").fontSize(7).fillColor("#000000");

      doc.text(item.category_name || "-", SIDE_MARGIN, y + 3, {
        width: CATEGORY_WIDTH - 2,
        ellipsis: true,
      });

      // ==========================================
      // SWEET NAME - HINDI
      // ==========================================

      doc.font("Hindi").fontSize(7);

      doc.text(
        item.hindi_sweets_name || "-",
        SIDE_MARGIN + CATEGORY_WIDTH,
        y + 3,
        {
          width: SWEET_WIDTH - 2,
          ellipsis: true,
        },
      );

      // ==========================================
      // QUANTITY - ENGLISH
      // ==========================================

      const quantityText =
        item.unit && item.unit !== "-"
          ? `${qty} ${String(item.unit).toUpperCase()}`
          : `${qty}`;

      doc.font("Helvetica").fontSize(7);

      doc.text(
        quantityText,
        SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH,
        y + 3,
        {
          width: QTY_WIDTH,
          align: "center",
          ellipsis: true,
        },
      );

      doc.y = y + ROW_HEIGHT;

      // ==========================================
      // ROW SEPARATOR
      // ==========================================

      doc
        .moveTo(SIDE_MARGIN, doc.y)
        .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
        .lineWidth(0.25)
        .stroke();
    }

    // =====================================================
    // DRAW TOTAL
    // =====================================================

    function drawTotal(total) {
      const y = doc.y;

      // ENGLISH
      doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");

      doc.text("TOTAL", SIDE_MARGIN, y + 4, {
        width: CATEGORY_WIDTH + SWEET_WIDTH,
        align: "right",
      });

      doc.text(
        String(total),
        SIDE_MARGIN + CATEGORY_WIDTH + SWEET_WIDTH,
        y + 4,
        {
          width: QTY_WIDTH,
          align: "center",
        },
      );

      doc.y = y + 20;

      doc
        .moveTo(SIDE_MARGIN, doc.y)
        .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
        .lineWidth(0.7)
        .stroke();
    }

    // =====================================================
    // DRAW FOOTER
    // =====================================================

    function drawFooter() {
      doc.moveDown(0.5);

      // ENGLISH
      doc
        .font("Helvetica")
        .fontSize(6.5)
        .fillColor("#555555")
        .text("System Generated", {
          width: CONTENT_WIDTH,
          align: "center",
        });

      doc.fillColor("#000000");
    }

    // =====================================================
    // DRAW CUTTING LINE
    // =====================================================

    function drawCuttingLine() {
      doc.moveDown(0.5);

      const y = doc.y + 4;

      // -----------------------------------------------
      // DASHED CUT LINE
      // -----------------------------------------------

      doc
        .save()
        .dash(3, {
          space: 3,
        })
        .moveTo(SIDE_MARGIN, y)
        .lineTo(PAPER_WIDTH - SIDE_MARGIN, y)
        .lineWidth(0.8)
        .stroke()
        .undash()
        .restore();

      // -----------------------------------------------
      // SCISSORS ICON - RIGHT SIDE
      // -----------------------------------------------

      const scissorsX = PAPER_WIDTH - SIDE_MARGIN - 12;

      const scissorsY = y - 1;

      doc
        .save()
        .lineWidth(0.8)

        // Upper handle
        .circle(scissorsX - 4, scissorsY - 2, 2.5)
        .stroke()

        // Lower handle
        .circle(scissorsX - 4, scissorsY + 5, 2.5)
        .stroke()

        // Upper blade
        .moveTo(scissorsX - 2, scissorsY)
        .lineTo(scissorsX + 7, scissorsY + 7)
        .stroke()

        // Lower blade
        .moveTo(scissorsX - 2, scissorsY + 3)
        .lineTo(scissorsX + 7, scissorsY - 4)
        .stroke()

        .restore();

      doc.y = y + 14;
    }

    // =====================================================
    // PROCESS DEPARTMENTS
    // =====================================================

    departments.forEach((department, departmentIndex) => {
      const departmentPages = splitItems(department.items);

      departmentPages.forEach((pageItems, pageIndex) => {
        // -----------------------------------------
        // FINAL PAGE CHECK
        // -----------------------------------------

        const isFinalDepartmentPage = pageIndex === departmentPages.length - 1;

        // -----------------------------------------
        // NEW PAGE
        // -----------------------------------------

        if (departmentIndex !== 0 || pageIndex !== 0) {
          const pageHeight = calculatePageHeight(
            pageItems.length,
            isFinalDepartmentPage,
          );

          doc.addPage({
            size: [PAPER_WIDTH, pageHeight],

            margins: {
              top: 6,
              bottom: 6,
              left: SIDE_MARGIN,
              right: SIDE_MARGIN,
            },
          });
        }

        // -----------------------------------------
        // HEADER
        // -----------------------------------------

        drawHeader(department, pageIndex > 0);

        // -----------------------------------------
        // TABLE HEADER
        // -----------------------------------------

        drawTableHeader();

        // -----------------------------------------
        // ITEMS
        // -----------------------------------------

        let pageTotal = 0;

        pageItems.forEach((item) => {
          pageTotal += Number(item.quantity || 0);

          drawItem(item);
        });

        // -----------------------------------------
        // TOTAL
        // -----------------------------------------

        if (isFinalDepartmentPage) {
          const departmentTotal = department.items.reduce(
            (sum, item) => sum + Number(item.quantity || 0),
            0,
          );

          drawTotal(departmentTotal);
        } else {
          const y = doc.y;

          doc
            .font("Helvetica-Bold")
            .fontSize(7.5)
            .text(`PAGE TOTAL: ${pageTotal}`, SIDE_MARGIN, y + 4, {
              width: TABLE_WIDTH,
              align: "right",
            });

          doc.y = y + 20;

          doc
            .moveTo(SIDE_MARGIN, doc.y)
            .lineTo(SIDE_MARGIN + TABLE_WIDTH, doc.y)
            .lineWidth(0.5)
            .stroke();
        }

        // -----------------------------------------
        // FOOTER
        // -----------------------------------------

        drawFooter();

        // -----------------------------------------
        // CUTTING LINE
        // -----------------------------------------

        if (isFinalDepartmentPage) {
          drawCuttingLine();
        }
      });
    });

    // =====================================================
    // END PDF
    // =====================================================

    doc.end();

    // =====================================================
    // SEND RESPONSE AFTER PDF CREATED
    // =====================================================

    writeStream.on("finish", () => {
      const fileUrl = `/uploads/DepartmentSlips/${fileName}`;

      const serverUrl = "https://api.joswee.cloud";

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Department slip generated successfully",
        filePath: serverUrl + fileUrl,
      });
    });

    writeStream.on("error", (error) => {
      console.log("Department PDF write error:", error);

      if (!res.headersSent) {
        return res.status(500).send("Error writing department slip");
      }
    });
  } catch (error) {
    console.log("downloadDepartmentSlipPDF error:", error);

    if (!res.headersSent) {
      return res.status(500).send("Error generating department slip");
    }
  }
}

async function getRemainingOrderItems(orderId) {
  try {
    const query = `
      SELECT
        root.row_id AS order_item_id,
        root.order_id,
        root.sweet_id,
        root.counter_id,

        root.quantity::numeric AS requested_quantity,

        COALESCE(
          root.supplied_quantity,
          0
        )::numeric AS original_supplied_quantity,

        COALESCE(
          (
            SELECT SUM(
              COALESCE(child.supplied_quantity, 0)
            )
            FROM sms.order_items child
            WHERE child.parent_order_item_id = root.row_id
          ),
          0
        )::numeric AS reorder_supplied_quantity,

        COALESCE(
          root.cancelled_quantity,
          0
        )::numeric AS cancelled_quantity,

        (
          root.quantity::numeric
          -
          COALESCE(root.supplied_quantity, 0)::numeric
          -
          COALESCE(
            (
              SELECT SUM(
                COALESCE(child.supplied_quantity, 0)
              )
              FROM sms.order_items child
              WHERE child.parent_order_item_id = root.row_id
            ),
            0
          )::numeric
          -
          COALESCE(root.cancelled_quantity, 0)::numeric
        ) AS remaining_quantity

      FROM sms.order_items root

      WHERE root.order_id = '${orderId}'
      AND root.parent_order_item_id IS NULL

      ORDER BY root.cr_on ASC
    `;

    const result = await db_query.customQuery(
      query,
      "Get Remaining Order Items",
    );

    return result.data || [];
  } catch (error) {
    console.error("getRemainingOrderItems error:", error);
    throw error;
  }
}

// async function reorderRemaining(req, res) {
//   try {
//     const user = req.data;

//     // =============================================
//     // ROLE VALIDATION
//     // =============================================

//     if (!user || user.user_role !== "SHOP_ADMIN") {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Only SHOP_ADMIN can reorder remaining quantity",
//         data: [],
//       });
//     }

//     const { order_id, items } = req.data || {};

//     // =============================================
//     // BASIC VALIDATION
//     // =============================================

//     if (!order_id) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order ID required",
//         data: [],
//       });
//     }

//     if (!Array.isArray(items) || items.length === 0) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Items required",
//         data: [],
//       });
//     }

//     if (!user.shopId) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Shop ID not found in token",
//         data: [],
//       });
//     }

//     const shopId = user.shopId;

//     const safeOrderId = order_id.trim().replaceAll("'", "`");

//     // =============================================
//     // UNIQUE ITEM IDS
//     // =============================================

//     const itemIds = [
//       ...new Set(
//         items
//           .map((x) => x.order_item_id)
//           .filter(Boolean)
//           .map((id) => id.trim()),
//       ),
//     ];

//     if (itemIds.length === 0) {
//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Valid order item IDs required",
//         data: [],
//       });
//     }

//     const itemIdString = itemIds
//       .map((id) => `'${id.replaceAll("'", "`")}'`)
//       .join(",");

//     // =============================================
//     // BEGIN TRANSACTION
//     // =============================================

//     await connect_db.query("BEGIN");

//     // =============================================
//     // CHECK PARENT ORDER
//     // =============================================

//     const orderQuery = `
//       SELECT
//         row_id,
//         shop_id,
//         supplier_id,
//         order_status,
//         order_type,
//         parent_order_id,
//         resolution_status
//       FROM sms.orders
//       WHERE row_id = '${safeOrderId}'
//       AND shop_id = '${shopId.replaceAll("'", "`")}'
//       LIMIT 1
//       FOR UPDATE
//     `;

//     const orderResult = await db_query.customQuery(
//       orderQuery,
//       "Check Parent Order",
//     );

//     if (!orderResult.data?.length) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order not found",
//         data: [],
//       });
//     }

//     const parentOrder = orderResult.data[0];

//     // =============================================
//     // REORDER ONLY FOR NORMAL / REORDER ORDER
//     // =============================================

//     if (!["NORMAL", "REORDER"].includes(parentOrder.order_type || "NORMAL")) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Invalid order type for reorder",
//         data: [],
//       });
//     }

//     // =============================================
//     // ORDER STATUS VALIDATION
//     // =============================================

//     if (
//       !["DELIVERED", "DISPATCHED", "ACCEPTED", "PARTIAL"].includes(
//         parentOrder.order_status,
//       )
//     ) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Re-order is not allowed for current order status",
//         data: [],
//       });
//     }

//     // =============================================
//     // RESOLUTION CHECK
//     // =============================================

//     if (parentOrder.resolution_status === "RESOLVED") {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Order is already resolved. No remaining quantity available",
//         data: [],
//       });
//     }

//     // =============================================
//     // FETCH ROOT ITEMS
//     // =============================================

//     const remainingQuery = `
//       SELECT
//         root.row_id AS order_item_id,
//         root.sweet_id,
//         root.counter_id,
//         root.quantity,
//         root.supplied_quantity,
//         root.cancelled_quantity,

//         GREATEST(
//           0,
//           root.quantity::numeric
//           - COALESCE(root.supplied_quantity, 0)::numeric
//           - COALESCE(
//               (
//                 SELECT SUM(
//                   COALESCE(child.supplied_quantity, 0)::numeric
//                 )
//                 FROM sms.order_items child
//                 WHERE child.parent_order_item_id = root.row_id
//               ),
//               0
//             )
//           - COALESCE(root.cancelled_quantity, 0)::numeric
//         ) AS remaining_quantity

//       FROM sms.order_items root

//       WHERE root.row_id IN (${itemIdString})

//       AND root.order_id = '${safeOrderId}'

//       AND root.parent_order_item_id IS NULL

//       FOR UPDATE
//     `;

//     const remainingResult = await db_query.customQuery(
//       remainingQuery,
//       "Calculate Remaining",
//     );

//     // =============================================
//     // CHECK ALL REQUESTED ITEMS ARE VALID ROOT ITEMS
//     // =============================================

//     if (
//       !remainingResult.data ||
//       remainingResult.data.length !== itemIds.length
//     ) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "Some order items are invalid or are not root order items",
//         data: [],
//       });
//     }

//     // =============================================
//     // ONLY ITEMS WITH REMAINING QUANTITY
//     // =============================================

//     const validItems = (remainingResult.data || []).filter(
//       (item) => Number(item.remaining_quantity) > 0,
//     );

//     if (validItems.length === 0) {
//       await connect_db.query("ROLLBACK");

//       return libFunc.sendResponse(res, {
//         status: 1,
//         msg: "No remaining quantity available",
//         data: [],
//       });
//     }

//     // =============================================
//     // CREATE REORDER ORDER
//     // =============================================

//     const reorderOrderId =
//       Date.now() + "_" + Math.random().toString(36).substring(2, 7);

//     const createOrderQuery = `
//       INSERT INTO sms.orders (
//         row_id,
//         shop_id,
//         supplier_id,
//         order_status,
//         order_date,
//         parent_order_id,
//         order_type,
//         resolution_status
//       )
//       VALUES (
//         '${reorderOrderId}',
//         '${parentOrder.shop_id}',
//         '${parentOrder.supplier_id}',
//         'PENDING',
//         NOW(),
//         '${safeOrderId}',
//         'REORDER',
//         'OPEN'
//       )
//     `;

//     await db_query.customQuery(createOrderQuery, "Create Reorder Order");

//     // =============================================
//     // CREATE REORDER ITEMS
//     // =============================================

//     for (const item of validItems) {
//       const reorderItemId =
//         Date.now() + "_" + Math.random().toString(36).substring(2, 7);

//       const quantity = Number(item.remaining_quantity);

//       await db_query.customQuery(
//         `
//         INSERT INTO sms.order_items (
//           row_id,
//           order_id,
//           request_id,
//           sweet_id,
//           quantity,
//           counter_id,
//           supplied_quantity,
//           cancelled_quantity,
//           item_status,
//           parent_order_item_id,
//           remaining_action,
//           remaining_action_on
//         )
//         VALUES (
//           '${reorderItemId}',
//           '${reorderOrderId}',
//           NULL,
//           '${item.sweet_id}',
//           ${quantity},
//           '${item.counter_id}',
//           0,
//           0,
//           'PENDING',
//           '${item.order_item_id}',
//           'PENDING',
//           NULL
//         )
//         `,
//         "Create Reorder Item",
//       );

//       // =========================================
//       // MARK ROOT ITEM AS REORDERED
//       // =========================================

//       await db_query.customQuery(`
//         UPDATE sms.order_items
//         SET
//           remaining_action = 'REORDERED',
//           remaining_action_on = NOW(),
//           up_on = NOW()
//         WHERE row_id = '${item.order_item_id}'
//       `);
//     }

//     // =============================================
//     // PARENT ORDER REMAINS OPEN
//     // =============================================

//     await db_query.customQuery(`
//       UPDATE sms.orders
//       SET
//         resolution_status = 'OPEN',
//         up_on = NOW()
//       WHERE row_id = '${safeOrderId}'
//     `);

//     // =============================================
//     // COMMIT
//     // =============================================

//     await connect_db.query("COMMIT");

//     // =============================================
//     // NOTIFY SUPPLIER
//     // =============================================

//     const supplierUsers = await db_query.customQuery(`
//       SELECT
//         row_id
//       FROM sms.users
//       WHERE supplier_id = '${parentOrder.supplier_id}'
//     `);

//     if (supplierUsers.data?.length) {
//       for (const supplierUser of supplierUsers.data) {
//         await createNotification({
//           user_id: supplierUser.row_id,

//           title: "Re-order Received",

//           message: `Re-order created with ${validItems.length} item(s)`,

//           type: "ORDER",

//           reference_id: reorderOrderId,
//         });
//       }
//     }

//     // =============================================
//     // RESPONSE
//     // =============================================

//     return libFunc.sendResponse(res, {
//       status: 0,

//       msg: "Remaining quantity reordered successfully",

//       data: {
//         parent_order_id: order_id,

//         reorder_order_id: reorderOrderId,

//         order_type: "REORDER",

//         resolution_status: "OPEN",

//         items: validItems.map((item) => ({
//           order_item_id: item.order_item_id,
//           sweet_id: item.sweet_id,
//           counter_id: item.counter_id,
//           remaining_quantity: Number(item.remaining_quantity),
//         })),
//       },
//     });
//   } catch (error) {
//     console.error("reorderRemaining error:", error);

//     try {
//       await connect_db.query("ROLLBACK");
//     } catch (rollbackError) {
//       console.log("Rollback error:", rollbackError);
//     }

//     return libFunc.sendResponse(res, {
//       status: 1,
//       msg: "Failed to reorder remaining quantity",
//       data: [],
//       error: error.message,
//     });
//   }
// }

async function reorderRemaining(req, res) {
  try {
    const user = req.data;

    // =====================================================
    // ROLE VALIDATION
    // =====================================================

    if (!user || user.user_role !== "SHOP_ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only SHOP_ADMIN can reorder remaining quantity",
        data: [],
      });
    }

    const { order_id, items } = req.data || {};

    // =====================================================
    // BASIC VALIDATION
    // =====================================================

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
        data: [],
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Items required",
        data: [],
      });
    }

    if (!user.shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID not found in token",
        data: [],
      });
    }

    const shopId = user.shopId;

    const safeOrderId = String(order_id).trim().replaceAll("'", "`");

    const safeShopId = String(shopId).trim().replaceAll("'", "`");

    // =====================================================
    // UNIQUE ITEM IDS
    // =====================================================

    const itemIds = [
      ...new Set(
        items
          .map((x) => x.order_item_id)
          .filter(Boolean)
          .map((id) => String(id).trim()),
      ),
    ];

    if (itemIds.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Valid order item IDs required",
        data: [],
      });
    }

    const itemIdString = itemIds
      .map((id) => `'${id.replaceAll("'", "`")}'`)
      .join(",");

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================

    await connect_db.query("BEGIN");

    // =====================================================
    // GET SELECTED ORDER
    //
    // If selected order is REORDER,
    // parent_order_id will point to root order.
    // =====================================================

    const orderQuery = `
      SELECT
        row_id,
        shop_id,
        supplier_id,
        order_status,
        order_type,
        parent_order_id,
        resolution_status
      FROM sms.orders
      WHERE row_id = '${safeOrderId}'
        AND shop_id = '${safeShopId}'
      LIMIT 1
      FOR UPDATE
    `;

    const orderResult = await db_query.customQuery(
      orderQuery,
      "Check Reorder Source Order",
    );

    if (!orderResult.data?.length) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order not found",
        data: [],
      });
    }

    const selectedOrder = orderResult.data[0];

    // =====================================================
    // VALID ORDER TYPE
    // =====================================================

    if (!["NORMAL", "REORDER"].includes(selectedOrder.order_type || "NORMAL")) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid order type for reorder",
        data: [],
      });
    }

    // =====================================================
    // FIND ROOT ORDER
    //
    // NORMAL:
    // rootOrderId = selected order
    //
    // REORDER:
    // rootOrderId = original parent order
    // =====================================================

    let rootOrderId = selectedOrder.row_id;

    if (
      selectedOrder.order_type === "REORDER" &&
      selectedOrder.parent_order_id
    ) {
      rootOrderId = selectedOrder.parent_order_id;
    }

    rootOrderId = String(rootOrderId).trim().replaceAll("'", "`");

    // =====================================================
    // FETCH ROOT ORDER
    // =====================================================

    const rootOrderQuery = `
      SELECT
        row_id,
        shop_id,
        supplier_id,
        order_status,
        order_type,
        parent_order_id,
        resolution_status
      FROM sms.orders
      WHERE row_id = '${rootOrderId}'
        AND shop_id = '${safeShopId}'
      LIMIT 1
      FOR UPDATE
    `;

    const rootOrderResult = await db_query.customQuery(
      rootOrderQuery,
      "Check Root Order",
    );

    if (!rootOrderResult.data?.length) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Root order not found",
        data: [],
      });
    }

    const rootOrder = rootOrderResult.data[0];

    // =====================================================
    // ROOT ORDER MUST NOT BE RESOLVED
    // =====================================================

    if (rootOrder.resolution_status === "RESOLVED") {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order is already resolved. No remaining quantity available",
        data: [],
      });
    }

    // =====================================================
    // ORDER STATUS VALIDATION
    //
    // Reorder can happen after:
    //
    // ACCEPTED
    // PARTIAL
    // DISPATCHED
    // DELIVERED
    // =====================================================

    if (
      !["DELIVERED", "DISPATCHED", "ACCEPTED", "PARTIAL"].includes(
        selectedOrder.order_status,
      )
    ) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Re-order is not allowed for current order status",
        data: [],
      });
    }

    // =====================================================
    // RESOLVE REQUESTED ITEM IDS TO ROOT ITEMS
    //
    // User can send:
    //
    // 1. Original/root order_item_id
    //
    // OR
    //
    // 2. Reorder child order_item_id
    //
    // In both cases we find the ROOT item.
    // =====================================================

    const resolveRootItemsQuery = `
      SELECT
        child.row_id AS requested_item_id,

        CASE
          WHEN child.parent_order_item_id IS NULL
            THEN child.row_id

          ELSE child.parent_order_item_id
        END AS root_order_item_id

      FROM sms.order_items child

      WHERE child.row_id IN (${itemIdString})

      OR child.parent_order_item_id IN (${itemIdString})
    `;

    const resolveRootItemsResult = await db_query.customQuery(
      resolveRootItemsQuery,
      "Resolve Root Order Items",
    );

    const resolvedRows = resolveRootItemsResult.data || [];

    // =====================================================
    // CREATE ROOT ITEM ID MAP
    // =====================================================

    const rootItemIds = [
      ...new Set(
        resolvedRows.map((item) => item.root_order_item_id).filter(Boolean),
      ),
    ];

    if (rootItemIds.length === 0) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "No valid root order items found",
        data: [],
      });
    }

    const rootItemIdString = rootItemIds
      .map((id) => `'${String(id).replaceAll("'", "`")}'`)
      .join(",");

    // =====================================================
    // FETCH ROOT ITEMS + CALCULATE ACTUAL REMAINING
    //
    // Remaining:
    //
    // Root Requested
    // - Root Supplied
    // - All Reorder Supplied
    // - Cancelled
    //
    // IMPORTANT:
    // quantity is TEXT in order_items,
    // therefore ::numeric is required.
    //
    // NEW:
    // order_unit and basic_quantity are preserved.
    // =====================================================

    const remainingQuery = `
      SELECT

        root.row_id AS order_item_id,

        root.sweet_id,

        root.counter_id,

        root.quantity,

        /* NEW: ORDER UNIT */
        root.order_unit,

        /* NEW: BASIC QUANTITY */
        root.basic_quantity,

        root.supplied_quantity,

        root.cancelled_quantity,

        root.remaining_action,

        root.remaining_action_on,

        /* ================================================
           REORDER SUPPLIED
        ================================================= */

        COALESCE(
          (
            SELECT SUM(
              COALESCE(
                child.supplied_quantity,
                0
              )::numeric
            )

            FROM sms.order_items child

            WHERE child.parent_order_item_id =
                  root.row_id
          ),
          0
        )::numeric AS reorder_supplied_quantity,

        /* ================================================
           ACTUAL REMAINING
        ================================================= */

        GREATEST(

          root.quantity::numeric

          -

          COALESCE(
            root.supplied_quantity,
            0
          )::numeric

          -

          COALESCE(
            (
              SELECT SUM(
                COALESCE(
                  child.supplied_quantity,
                  0
                )::numeric
              )

              FROM sms.order_items child

              WHERE child.parent_order_item_id =
                    root.row_id
            ),
            0
          )::numeric

          -

          COALESCE(
            root.cancelled_quantity,
            0
          )::numeric,

          0

        ) AS remaining_quantity

      FROM sms.order_items root

      WHERE root.row_id IN (
        ${rootItemIdString}
      )

      AND root.order_id = '${rootOrderId}'

      AND root.parent_order_item_id IS NULL

      FOR UPDATE
    `;

    const remainingResult = await db_query.customQuery(
      remainingQuery,
      "Calculate Root Remaining Quantity",
    );

    const rootItems = remainingResult.data || [];

    // =====================================================
    // CHECK ALL ITEMS ARE VALID
    // =====================================================

    if (rootItems.length !== rootItemIds.length) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Some order items are invalid or are not root order items",
        data: [],
      });
    }

    // =====================================================
    // ONLY ITEMS WITH REMAINING QUANTITY
    // =====================================================

    const validItems = (remainingResult.data || []).filter(
      (item) => Number(item.remaining_quantity) > 0,
    );

    if (validItems.length === 0) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,
        msg: "No remaining quantity available",
        data: [],
      });
    }

    // =====================================================
    // ROOT ITEM IDS
    // =====================================================

    const validRootItemIds = validItems.map(
      (item) => `'${String(item.order_item_id).replaceAll("'", "`")}'`,
    );

    // =====================================================
    // CHECK ACTIVE REORDER
    //
    // PENDING / ACCEPTED
    // → BLOCK
    //
    // PARTIAL
    // → ALLOW next reorder
    //
    // REJECTED
    // → ALLOW
    //
    // DELIVERED
    // → ALLOW if remaining > 0
    // =====================================================

    const activeReorderQuery = `
      SELECT

        child.parent_order_item_id
          AS root_order_item_id,

        child.order_id
          AS reorder_order_id,

        child.row_id
          AS reorder_order_item_id,

        child.quantity::numeric
          AS reorder_quantity,

        COALESCE(
          child.supplied_quantity,
          0
        )::numeric AS supplied_quantity,

        COALESCE(
          child.cancelled_quantity,
          0
        )::numeric AS cancelled_quantity,

        GREATEST(
          child.quantity::numeric
          -
          COALESCE(
            child.supplied_quantity,
            0
          )::numeric
          -
          COALESCE(
            child.cancelled_quantity,
            0
          )::numeric,
          0
        ) AS reorder_remaining_quantity,

        child.item_status,

        reorder.order_status,

        reorder.resolution_status,

        reorder.order_type,

        reorder.parent_order_id

      FROM sms.order_items child

      INNER JOIN sms.orders reorder
        ON reorder.row_id = child.order_id

      WHERE child.parent_order_item_id IN (
        ${validRootItemIds.join(",")}
      )

      AND reorder.order_type = 'REORDER'

      AND GREATEST(
        child.quantity::numeric
        -
        COALESCE(
          child.supplied_quantity,
          0
        )::numeric
        -
        COALESCE(
          child.cancelled_quantity,
          0
        )::numeric,
        0
      ) > 0

      AND child.item_status IN (
        'PENDING',
        'ACCEPTED'
      )

      ORDER BY reorder.cr_on DESC

      LIMIT 1
    `;

    const activeReorderResult = await db_query.customQuery(
      activeReorderQuery,
      "Check Active Reorder",
    );

    const activeReorders = activeReorderResult.data || [];

    // =====================================================
    // BLOCK DUPLICATE / ACTIVE REORDER
    // =====================================================

    if (activeReorders.length > 0) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,

        msg: "Re-order is already in progress for one or more items. Please wait until the current re-order is processed.",

        data: activeReorders.map((item) => ({
          root_order_item_id: item.root_order_item_id,

          reorder_order_id: item.reorder_order_id,

          reorder_order_item_id: item.reorder_order_item_id,

          reorder_quantity: Number(item.reorder_quantity || 0),

          supplied_quantity: Number(item.supplied_quantity || 0),

          cancelled_quantity: Number(item.cancelled_quantity || 0),

          remaining_quantity: Number(item.reorder_remaining_quantity || 0),

          item_status: item.item_status,

          order_status: item.order_status,

          resolution_status: item.resolution_status,

          order_type: item.order_type,

          parent_order_id: item.parent_order_id,
        })),
      });
    }

    // =====================================================
    // CREATE REORDER ORDER
    // =====================================================

    const reorderOrderId =
      Date.now() + "_" + Math.random().toString(36).substring(2, 7);

    const createOrderQuery = `
      INSERT INTO sms.orders (

        row_id,

        shop_id,

        supplier_id,

        order_status,

        order_date,

        parent_order_id,

        order_type,

        resolution_status

      )

      VALUES (

        '${reorderOrderId}',

        '${rootOrder.shop_id}',

        '${rootOrder.supplier_id}',

        'PENDING',

        NOW(),

        '${rootOrderId}',

        'REORDER',

        'OPEN'

      )
    `;

    await db_query.customQuery(createOrderQuery, "Create Reorder Order");

    // =====================================================
    // CREATE REORDER ITEMS
    // =====================================================

    const createdItems = [];

    for (const item of validItems) {
      const reorderItemId =
        Date.now() + "_" + Math.random().toString(36).substring(2, 7);

      const quantity = Number(item.remaining_quantity);

      // ===================================================
      // SAFETY
      // ===================================================

      if (!Number.isFinite(quantity) || quantity <= 0) {
        continue;
      }

      // ===================================================
      // BASIC QUANTITY FOR REORDER
      //
      // Keep existing remaining quantity logic.
      // Preserve original unit.
      // ===================================================

      const orderUnit = item.order_unit || null;

      const basicQuantity =
        item.basic_quantity !== null && item.basic_quantity !== undefined
          ? Number(item.basic_quantity)
          : quantity;

      // ===================================================
      // CREATE REORDER ITEM
      // ===================================================

      await db_query.customQuery(
        `
          INSERT INTO sms.order_items (

            row_id,

            order_id,

            request_id,

            sweet_id,

            quantity,

            order_unit,

            basic_quantity,

            counter_id,

            supplied_quantity,

            cancelled_quantity,

            item_status,

            parent_order_item_id,

            remaining_action,

            remaining_action_on

          )

          VALUES (

            '${reorderItemId}',

            '${reorderOrderId}',

            NULL,

            '${item.sweet_id}',

            ${quantity},

            ${
              orderUnit
                ? `'${String(orderUnit)
                    .replaceAll("'", "`")
                    .trim()
                    .toUpperCase()}'`
                : "NULL"
            },

            ${basicQuantity},

            '${item.counter_id}',

            0,

            0,

            'PENDING',

            '${item.order_item_id}',

            'PENDING',

            NULL

          )
        `,
        "Create Reorder Item",
      );

      // ===================================================
      // MARK ROOT ITEM
      // ===================================================

      await db_query.customQuery(
        `
          UPDATE sms.order_items

          SET

            remaining_action = 'REORDERED',

            remaining_action_on = NOW(),

            up_on = NOW()

          WHERE row_id =
                '${item.order_item_id}'
        `,
        "Mark Root Item Reordered",
      );

      // ===================================================
      // RESPONSE ITEM
      // ===================================================

      createdItems.push({
        root_order_item_id: item.order_item_id,

        reorder_order_item_id: reorderItemId,

        sweet_id: item.sweet_id,

        counter_id: item.counter_id,

        reorder_quantity: quantity,

        order_unit: orderUnit,

        basic_quantity: basicQuantity,

        previous_supplied_quantity: Number(item.supplied_quantity || 0),

        previous_reorder_supplied_quantity: Number(
          item.reorder_supplied_quantity || 0,
        ),

        remaining_quantity: quantity,
      });
    }

    // =====================================================
    // SAFETY: NO ITEM CREATED
    // =====================================================

    if (createdItems.length === 0) {
      await connect_db.query("ROLLBACK");

      return libFunc.sendResponse(res, {
        status: 1,

        msg: "No valid remaining items available for reorder",

        data: [],
      });
    }

    // =====================================================
    // ROOT ORDER REMAINS OPEN
    //
    // Because business resolution is across
    // original + reorder orders.
    // =====================================================

    await db_query.customQuery(
      `
        UPDATE sms.orders

        SET

          resolution_status = 'OPEN',

          up_on = NOW()

        WHERE row_id =
              '${rootOrderId}'
      `,
      "Keep Root Order Open",
    );

    // =====================================================
    // COMMIT
    // =====================================================

    await connect_db.query("COMMIT");

    // =====================================================
    // NOTIFY SUPPLIER
    // =====================================================

    try {
      const supplierUsers = await db_query.customQuery(
        `
          SELECT
            row_id

          FROM sms.users

          WHERE supplier_id =
                '${rootOrder.supplier_id}'
        `,
        "Get Supplier Users",
      );

      if (supplierUsers.data?.length) {
        for (const supplierUser of supplierUsers.data) {
          await createNotification({
            user_id: supplierUser.row_id,

            title: "Re-order Received",

            message: `Re-order ${reorderOrderId} created with ${createdItems.length} item(s)`,

            type: "ORDER",

            reference_id: reorderOrderId,

            reference_type: "ORDER",

            priority: "NORMAL",
          });
        }
      }
    } catch (notificationError) {
      // Notification failure should not
      // make successful reorder fail.

      console.log("Reorder notification error:", notificationError);
    }

    // =====================================================
    // RESPONSE
    // =====================================================

    return libFunc.sendResponse(res, {
      status: 0,

      msg: "Remaining quantity reordered successfully",

      data: {
        root_order_id: rootOrderId,

        requested_from_order_id: order_id,

        reorder_order_id: reorderOrderId,

        order_type: "REORDER",

        parent_order_id: rootOrderId,

        resolution_status: "OPEN",

        items: createdItems,
      },
    });
  } catch (error) {
    console.error("reorderRemaining error:", error);

    // =====================================================
    // ROLLBACK
    // =====================================================

    try {
      await connect_db.query("ROLLBACK");
    } catch (rollbackError) {
      console.log("Rollback error:", rollbackError);
    }

    return libFunc.sendResponse(res, {
      status: 1,

      msg: "Failed to reorder remaining quantity",

      data: [],

      error: error.message,
    });
  }
}
// {
//   "order_id": "ORDER-001",
//   "items": [
//     {
//       "order_item_id": "OI-001"
//     },
//     {
//       "order_item_id": "OI-002"
//     }
//   ]
// }

async function cancelRemaining(req, res) {
  try {
    const user = req.data;

    // =====================================================
    // ROLE CHECK
    // =====================================================

    if (!user || user.user_role !== "SHOP_ADMIN") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Only SHOP_ADMIN can cancel remaining quantity",
        data: [],
      });
    }

    const { order_id, items } = req.data;

    console.log("all items", items);

    if (!order_id) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Order ID required",
        data: [],
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Items required",
        data: [],
      });
    }

    const shopId = user.shopId;

    if (!shopId) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Shop ID not found",
        data: [],
      });
    }

    // =====================================================
    // UNIQUE ITEM IDS
    // =====================================================

    const itemIds = [
      ...new Set(items.map((x) => x.order_item_id).filter((id) => id)),
    ];

    if (itemIds.length === 0) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Valid order item IDs required",
        data: [],
      });
    }

    const itemIdString = itemIds.map((id) => `'${id}'`).join(",");

    // =====================================================
    // BEGIN TRANSACTION
    // =====================================================

    await db_query.customQuery("BEGIN", "Begin Cancel Remaining");

    try {
      // ===================================================
      // CHECK PARENT ORDER
      // ===================================================

      const orderQuery = `
        SELECT
          row_id,
          shop_id,
          supplier_id,
          order_status,
          order_type,
          resolution_status
        FROM sms.orders
        WHERE row_id = '${order_id}'
        AND shop_id = '${shopId}'
        LIMIT 1
        FOR UPDATE
      `;

      const orderResult = await db_query.customQuery(
        orderQuery,
        "Check Cancel Order",
      );

      if (!orderResult.data || orderResult.data.length === 0) {
        throw new Error("ORDER_NOT_FOUND");
      }

      const order = orderResult.data[0];

      // ===================================================
      // ALREADY RESOLVED CHECK
      // ===================================================

      if (order.resolution_status === "RESOLVED") {
        throw new Error("ORDER_ALREADY_RESOLVED");
      }

      // ===================================================
      // ORDER STATUS CHECK
      // ===================================================
      //
      // Cancellation is allowed only after supplier has
      // processed the order.
      //
      // PENDING is intentionally not allowed.
      //

      const allowedStatuses = [
        "ACCEPTED",
        "PARTIAL",
        "DISPATCHED",
        "DELIVERED",
      ];

      if (!allowedStatuses.includes(order.order_status)) {
        throw new Error("INVALID_ORDER_STATUS");
      }

      // ===================================================
      // GET ROOT ITEMS + LOCK
      // ===================================================

      const itemQuery = `
        SELECT
          root.row_id AS order_item_id,
          root.sweet_id,
          root.counter_id,
          root.quantity,

          COALESCE(
            root.supplied_quantity,
            0
          )::numeric AS supplied_quantity,

          COALESCE(
            root.cancelled_quantity,
            0
          )::numeric AS cancelled_quantity,

          GREATEST(
            0,

            root.quantity::numeric

            -

            COALESCE(
              root.supplied_quantity,
              0
            )::numeric

            -

            COALESCE(
              (
                SELECT SUM(
                  COALESCE(
                    child.supplied_quantity,
                    0
                  )::numeric
                )
                FROM sms.order_items child
                WHERE child.parent_order_item_id = root.row_id
              ),
              0
            )::numeric

            -

            COALESCE(
              root.cancelled_quantity,
              0
            )::numeric

          ) AS remaining_quantity

        FROM sms.order_items root

        JOIN sms.orders o
          ON o.row_id = root.order_id

        WHERE root.row_id IN (${itemIdString})

        AND root.order_id = '${order_id}'

        AND root.parent_order_item_id IS NULL

        AND o.shop_id = '${shopId}'

        FOR UPDATE
      `;

      const itemResult = await db_query.customQuery(
        itemQuery,
        "Get Remaining For Cancel",
      );

      const foundItems = itemResult.data || [];

      // ===================================================
      // CHECK ALL REQUESTED ITEMS EXIST
      // ===================================================

      if (foundItems.length !== itemIds.length) {
        throw new Error("INVALID_ORDER_ITEMS");
      }

      // ===================================================
      // ONLY ITEMS WITH REMAINING QUANTITY
      // ===================================================

      const validItems = foundItems.filter(
        (item) => Number(item.remaining_quantity) > 0,
      );

      if (validItems.length === 0) {
        throw new Error("NO_REMAINING_QUANTITY");
      }

      // ===================================================
      // CANCEL EXACT REMAINING QUANTITY
      // ===================================================

      for (const item of validItems) {
        const remaining = Number(item.remaining_quantity);

        const updateQuery = `
          UPDATE sms.order_items

          SET
            cancelled_quantity =
              COALESCE(
                cancelled_quantity,
                0
              ) + ${remaining},

            remaining_action = 'CANCELLED',

            remaining_action_on = NOW(),

            up_on = NOW()

          WHERE row_id = '${item.order_item_id}'
          AND order_id = '${order_id}'
          AND parent_order_item_id IS NULL
        `;

        await db_query.customQuery(updateQuery, "Cancel Remaining Item");
      }

      // ===================================================
      // UPDATE ORDER RESOLUTION
      // ===================================================

      await updateOrderResolution(order_id);

      // ===================================================
      // COMMIT
      // ===================================================

      await db_query.customQuery("COMMIT", "Commit Cancel Remaining");

      // ===================================================
      // RESPONSE
      // ===================================================

      return libFunc.sendResponse(res, {
        status: 0,
        msg: "Remaining quantity cancelled successfully",
        data: validItems.map((item) => ({
          order_item_id: item.order_item_id,
          sweet_id: item.sweet_id,
          counter_id: item.counter_id,
          cancelled_quantity: Number(item.remaining_quantity),
          remaining_quantity: 0,
          remaining_action: "CANCELLED",
        })),
      });
    } catch (error) {
      // ===================================================
      // ROLLBACK
      // ===================================================

      await db_query.customQuery("ROLLBACK", "Rollback Cancel Remaining");

      // ===================================================
      // BUSINESS ERRORS
      // ===================================================

      if (error.message === "ORDER_NOT_FOUND") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Order not found",
          data: [],
        });
      }

      if (error.message === "ORDER_ALREADY_RESOLVED") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Order is already resolved",
          data: [],
        });
      }

      if (error.message === "INVALID_ORDER_STATUS") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Remaining quantity cannot be cancelled while order is pending",
          data: [],
        });
      }

      if (error.message === "INVALID_ORDER_ITEMS") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "One or more order items are invalid",
          data: [],
        });
      }

      if (error.message === "NO_REMAINING_QUANTITY") {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "No remaining quantity available for cancellation",
          data: [],
        });
      }

      throw error;
    }
  } catch (error) {
    console.error("cancelRemaining error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Failed to cancel remaining quantity",
      data: [],
    });
  }
}

// {
//   "order_id": "ORDER-001",
//   "items": [
//     {
//       "order_item_id": "OI-002"
//     }
//   ]
// }

async function updateOrderResolution(orderId) {
  try {
    // =====================================================
    // GET ROOT ORDER ITEMS
    // =====================================================

    const query = `
      SELECT
        root.row_id,

        GREATEST(
          0,

          root.quantity::numeric

          -

          COALESCE(
            root.supplied_quantity,
            0
          )::numeric

          -

          COALESCE(
            (
              SELECT SUM(
                COALESCE(
                  child.supplied_quantity,
                  0
                )::numeric
              )
              FROM sms.order_items child
              WHERE child.parent_order_item_id = root.row_id
            ),
            0
          )::numeric

          -

          COALESCE(
            root.cancelled_quantity,
            0
          )::numeric

        ) AS remaining_quantity

      FROM sms.order_items root

      WHERE root.order_id = '${orderId}'

      AND root.parent_order_item_id IS NULL
    `;

    const result = await db_query.customQuery(query, "Check Order Resolution");

    const items = result.data || [];

    // =====================================================
    // NO ITEMS
    // =====================================================

    if (items.length === 0) {
      console.log(`No root items found for order: ${orderId}`);

      return;
    }

    // =====================================================
    // CHECK REMAINING
    // =====================================================

    const remainingExists = items.some(
      (item) => Number(item.remaining_quantity) > 0,
    );

    // =====================================================
    // UPDATE ORDER RESOLUTION
    // =====================================================

    const resolutionStatus = remainingExists ? "OPEN" : "RESOLVED";

    await db_query.customQuery(
      `
        UPDATE sms.orders
        SET
          resolution_status = '${resolutionStatus}',
          up_on = NOW()
        WHERE row_id = '${orderId}'
      `,
      `Update Order Resolution - ${resolutionStatus}`,
    );

    console.log(`Order ${orderId} resolution updated to ${resolutionStatus}`);
  } catch (error) {
    console.error("updateOrderResolution error:", error);

    throw error;
  }
}



async function createUnit(req, res) {
  try {
    const tablename = schema + ".units";

    const {
      unit_name = "",
      unit_type = "",
    } = req.data || {};

    const user = req.data;

    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    if (!unit_name.trim() || !unit_type) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unit name and unit type required",
      });
    }

    const unitName = unit_name.trim().toUpperCase();
    const unitType = unit_type.trim().toUpperCase();

    if (!["BASIC", "BULK"].includes(unitType)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Invalid unit type",
      });
    }

    const existing = await db_query.customQuery(`
      SELECT row_id
      FROM ${tablename}
      WHERE LOWER(unit_name) = LOWER('${unitName}')
      AND unit_type = '${unitType}'
      AND is_active = TRUE
    `);

    if (existing.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unit already exists",
      });
    }

    const columns = {
      row_id: libFunc.randomid(),
      unit_name: unitName,
      unit_type: unitType,
      is_active: true,
    };

    const resp = await db_query.addData(
      tablename,
      columns,
      null,
      "Unit"
    );

    return libFunc.sendResponse(res, resp);

  } catch (error) {
    console.log("createUnit error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}



async function getUnits(req, res) {
  try {
    const tablename = schema + ".units";

    const { unit_type = "" } = req.data || {};

    let typeCondition = "";

    if (unit_type) {
      const unitType = unit_type.trim().toUpperCase();

      if (!["BASIC", "BULK"].includes(unitType)) {
        return libFunc.sendResponse(res, {
          status: 1,
          msg: "Invalid unit type",
        });
      }

      typeCondition = `AND unit_type = '${unitType}'`;
    }

    const resp = await db_query.customQuery(`
      SELECT row_id, unit_name, unit_type
      FROM ${tablename}
      WHERE is_active = TRUE
      ${typeCondition}
      ORDER BY unit_name ASC
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Units fetched successfully",
      data: resp.data || [],
    });

  } catch (error) {
    console.log("getUnits error:", error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}



async function deleteUnit(req, res) {
  try {
    const tablename = schema + ".units";

    const { row_id } = req.data || {};

    const user = req.data || {};

    if (!["ADMIN", "SHOP_ADMIN"].includes(user.user_role)) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Access denied",
      });
    }

    if (!row_id || typeof row_id !== "string") {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Valid unit ID required",
      });
    }

    const check = await db_query.customQuery(`
      SELECT row_id
      FROM ${tablename}
      WHERE row_id = '${row_id}'
      AND is_active = TRUE
    `);

    if (!check.data?.length) {
      return libFunc.sendResponse(res, {
        status: 1,
        msg: "Unit not found",
      });
    }

    await db_query.customQuery(`
      UPDATE ${tablename}
      SET is_active = FALSE,
          up_on = now()
      WHERE row_id = '${row_id}'
    `);

    return libFunc.sendResponse(res, {
      status: 0,
      msg: "Unit deleted successfully",
    });

  } catch (error) {
    console.log("deleteUnit error:", error.stack || error);

    return libFunc.sendResponse(res, {
      status: 1,
      msg: "Something went wrong",
      error: error.message,
    });
  }
}