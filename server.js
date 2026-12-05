const express = require("express");
const mysql = require("mysql2");
const session = require("express-session");

const app = express();

/* ================= MIDDLEWARE ================= */

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));

app.use(session({
  secret: "secret123",
  resave: false,
  saveUninitialized: false
}));

/* ================= DATABASE ================= */

const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "ecocentrix"
});

db.connect((err)=>{
  if(err){
    console.log("DB Error:", err);
  } else {
    console.log("DB Connected");
  }
});

/* ================= AUTH ================= */

function auth(role){
  return (req,res,next)=>{
    if(!req.session.role || req.session.role!==role){
      return res.status(401).send("Unauthorized");
    }
    next();
  };
}

/* ================= LOGIN ================= */

app.post("/login",(req,res)=>{

const {role,username,password}=req.body;

console.log("LOGIN ATTEMPT:", role, username, password);

/* ===== ADMIN ===== */
if(role && role.toLowerCase()==="admin"){
  if(username==="admin" && password==="admin123"){
    req.session.role="admin";
    return res.redirect("/admin.html");
  }
  return res.redirect("/login-fail.html");
}

/* ===== CITIZEN / WORKER ===== */
const table = role==="citizen" ? "citizens" : "workers";

db.query(
  `SELECT * FROM ${table} WHERE phone=? AND password=?`,
  [username,password],

  (err,rows)=>{

    if(err){
      console.log("DB ERROR:", err);
      return res.send("Database Error");
    }

    console.log("DB RESULT:", rows);

    if(rows.length===0){
      return res.redirect("/login-fail.html");
    }

    req.session.role = role;
    req.session.userId = rows[0].id;

    console.log("LOGIN SUCCESS:", role);

    res.redirect(`/${role}-dashboard.html`);
  }
);

});

/* ================= LOGOUT ================= */

app.get("/logout",(req,res)=>{
  req.session.destroy(()=>{
    res.redirect("/login.html");
  });
});

/* ================= REGISTER ================= */

app.post("/citizen-register",(req,res)=>{

const {name,phone,password}=req.body;

db.query(
  "INSERT INTO citizens(name,phone,password) VALUES (?,?,?)",
  [name,phone,password],
  (err)=>{
    if(err){
      console.log(err);
      return res.send("Error registering citizen");
    }
    res.redirect("/login.html");
  }
);

});

/* ===== WORKER REGISTER ===== */

app.post("/worker-register",(req,res)=>{

const {name,phone,password,workzone}=req.body;

db.query(
  "INSERT INTO workers(name,phone,password,workzone) VALUES (?,?,?,?)",
  [name,phone,password,workzone],
  (err)=>{
    if(err){
      console.log(err);
      return res.send("Error registering worker");
    }
    res.redirect("/login.html");
  }
);

});

/* ================= CITIZEN ================= */

app.post("/complaint",auth("citizen"),(req,res)=>{

const {area,issue}=req.body;

db.query(
  "INSERT INTO complaints(citizen_id,area,issue,status) VALUES (?,?,?,'Pending')",
  [req.session.userId,area,issue],
  (err)=>{
    if(err){
      console.log(err);
      return res.send("Error submitting complaint");
    }
    res.send("Complaint submitted");
  }
);

});

/* ================= ADMIN ================= */

app.get("/api/admin/citizens",auth("admin"),(req,res)=>{
  db.query("SELECT * FROM citizens",(e,r)=>res.json(r));
});

app.get("/api/admin/workers",auth("admin"),(req,res)=>{
  db.query("SELECT * FROM workers",(e,r)=>res.json(r));
});

app.get("/api/admin/complaints",auth("admin"),(req,res)=>{

db.query(
`SELECT complaints.id,area,issue,status,
workers.name AS worker
FROM complaints
LEFT JOIN workers
ON complaints.worker_id=workers.id`,
(e,r)=>res.json(r)
);

});

/* ===== ASSIGN WORKER ===== */

app.post("/api/admin/assign",auth("admin"),(req,res)=>{

const {complaint_id,worker_id}=req.body;

db.query(
`UPDATE complaints
SET worker_id=?, status='Assigned'
WHERE id=?`,
[worker_id,complaint_id],
(err)=>{
  if(err){
    console.log(err);
    return res.send("Error assigning worker");
  }
  res.send("Assigned");
}
);

});

/* ================= WORKER ================= */

app.get("/worker/tasks",auth("worker"),(req,res)=>{

db.query(
`SELECT id,area,issue,status
FROM complaints
WHERE worker_id=?`,
[req.session.userId],
(e,r)=>res.json(r)
);

});

/* ================= SERVER ================= */

app.listen(9000,()=>{
  console.log("Server running http://localhost:9000");
});