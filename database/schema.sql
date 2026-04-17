-- ============================================================
-- Cloud-Based Complaint & Service Request Management System
-- Azure SQL Database Schema
-- ============================================================

-- Users Table
CREATE TABLE Users (
    user_id       INT IDENTITY(1,1) PRIMARY KEY,
    name          NVARCHAR(100)  NOT NULL,
    email         NVARCHAR(150)  NOT NULL UNIQUE,
    phone         NVARCHAR(20),
    password_hash NVARCHAR(255)  NOT NULL,
    role          NVARCHAR(20)   NOT NULL DEFAULT 'user'
                  CHECK (role IN ('user','admin','agent')),
    is_active     BIT            NOT NULL DEFAULT 1,
    created_at    DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at    DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME()
);

-- Agents Table
CREATE TABLE Agents (
    agent_id     INT IDENTITY(1,1) PRIMARY KEY,
    user_id      INT  NOT NULL UNIQUE,
    department   NVARCHAR(100),
    is_available BIT  NOT NULL DEFAULT 1,
    CONSTRAINT FK_Agents_Users FOREIGN KEY (user_id) REFERENCES Users(user_id)
);

-- Complaints Table
CREATE TABLE Complaints (
    complaint_id    INT IDENTITY(1,1) PRIMARY KEY,
    user_id         INT            NOT NULL,
    title           NVARCHAR(200)  NOT NULL,
    description     NVARCHAR(MAX)  NOT NULL,
    category        NVARCHAR(50)   NOT NULL
                    CHECK (category IN ('Technical','Billing','Service','Infrastructure','Other')),
    priority        NVARCHAR(20)   NOT NULL DEFAULT 'Medium'
                    CHECK (priority IN ('Low','Medium','High','Critical')),
    status          NVARCHAR(20)   NOT NULL DEFAULT 'Submitted'
                    CHECK (status IN ('Submitted','Assigned','In Progress','Resolved','Closed')),
    assigned_agent  INT,
    attachment_url  NVARCHAR(500),
    resolution_note NVARCHAR(MAX),
    created_date    DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_date    DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    resolved_date   DATETIME2,
    CONSTRAINT FK_Complaints_Users  FOREIGN KEY (user_id)        REFERENCES Users(user_id),
    CONSTRAINT FK_Complaints_Agents FOREIGN KEY (assigned_agent) REFERENCES Agents(agent_id)
);

-- Service Requests Table
CREATE TABLE ServiceRequests (
    request_id   INT IDENTITY(1,1) PRIMARY KEY,
    user_id      INT            NOT NULL,
    request_type NVARCHAR(50)   NOT NULL
                 CHECK (request_type IN ('Maintenance','Technical Support','Infrastructure','Other')),
    description  NVARCHAR(MAX)  NOT NULL,
    priority     NVARCHAR(20)   NOT NULL DEFAULT 'Medium'
                 CHECK (priority IN ('Low','Medium','High','Critical')),
    status       NVARCHAR(20)   NOT NULL DEFAULT 'Submitted'
                 CHECK (status IN ('Submitted','Assigned','In Progress','Resolved','Closed')),
    assigned_to  INT,
    created_date DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_date DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_SR_Users  FOREIGN KEY (user_id)     REFERENCES Users(user_id),
    CONSTRAINT FK_SR_Agents FOREIGN KEY (assigned_to) REFERENCES Agents(agent_id)
);

-- Activity Logs Table
CREATE TABLE ActivityLogs (
    log_id       INT IDENTITY(1,1) PRIMARY KEY,
    user_id      INT           NOT NULL,
    action       NVARCHAR(100) NOT NULL,
    entity_type  NVARCHAR(50),
    entity_id    INT,
    details      NVARCHAR(MAX),
    ip_address   NVARCHAR(50),
    created_at   DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Logs_Users FOREIGN KEY (user_id) REFERENCES Users(user_id)
);

-- Indexes for performance
CREATE INDEX IX_Complaints_UserId      ON Complaints(user_id);
CREATE INDEX IX_Complaints_Status      ON Complaints(status);
CREATE INDEX IX_Complaints_AssignedAgent ON Complaints(assigned_agent);
CREATE INDEX IX_SR_UserId              ON ServiceRequests(user_id);
CREATE INDEX IX_SR_Status              ON ServiceRequests(status);
CREATE INDEX IX_Logs_UserId            ON ActivityLogs(user_id);
CREATE INDEX IX_Logs_CreatedAt         ON ActivityLogs(created_at);

-- Seed admin user (password: Admin@123 — bcrypt hash)
INSERT INTO Users (name, email, phone, password_hash, role)
VALUES (
  'System Admin',
  'admin@complaintsys.com',
  '+1-000-000-0000',
  '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW',
  'admin'
);
