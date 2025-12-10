# SAP Business One SDK

A developer-friendly SDK for seamless integration with **SAP Business One**. This SDK gives you an easy and unified way to interact with:

- **SBO Service Layer**
- **SBO API Gateway**
- **SBO Databases** (supports both SAP HANA and Microsoft SQL Server)

---

## 🚀 Features

- **Unified API** — Interact with Service Layer, API Gateway, and underlying databases using one simple interface
- **Dual Database Support** — Connect to both **HANA** and **MSSQL** seamlessly
- **Type-Safe** — Benefit from strong typings and autocompletion
- **Easy Authentication** — Handle OAuth and Service Layer logins painlessly
- **CRUD Made Easy** — Simplified helpers for common business operations
- **Extensible** — Plug in your custom services or database queries

---

## 📦 Installation

```bash
# Using npm
npm install sbo-sdk

# Using pnpm
pnpm add sbo-sdk

# Using yarn
yarn add sbo-sdk

# Using bun
bun add sbo-sdk
```


---

## 🛠 Quick Start

```ts
import { SboDatabase, SboApi, SboReportApi } from 'sbo-sdk';

// Database client (for direct SQL queries)
const db = new SboDatabase({
  type: 'hana', // or 'mssql'
  server: 'my-sbo-server',
  username: 'manager',
  password: '********',
  database: 'SBODemoUS' // optional 
});

// API client (for Service Layer and API Gateway)
const api = new SboApi({
  server: 'https://my-sbo-server:50000',
  username: 'manager',
  password: '********',
  company: 'SBODemoUS',
});

// Report API client (for analytics/reporting features)
const reportApi = new SboReportApi({
  server: 'https://my-sbo-server:50000',
  username: 'manager',
  password: '********',
  company: 'SBODemoUS'
});

// Example: Get a list of Business Partners
const partners = await api.serviceLayer.BusinessPartners.getAll();

// Example: Run a direct query
const result = await db.query('SELECT * FROM OCRD');

// Example: Run a report (if applicable)
const reportResult = await reportApi.getReportPDF('A_SAMPLE_REPORT_ID');
```


---

## 🤝 Contributing

Pull requests, issues, and suggestions are very welcome! Please read our [Code Standards](./.claude/CLAUDE.md) before contributing.

---

## 🛡 License

MIT © 2025 Jiafu Chen

---

