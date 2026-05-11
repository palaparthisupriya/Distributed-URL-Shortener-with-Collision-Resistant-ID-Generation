# Distributed URL Shortener with Collision-Resistant ID Generation

A high-throughput, horizontally scalable URL shortening service built with Node.js, Redis, and PostgreSQL. This project implements advanced distributed system patterns including custom ID generation strategies, asynchronous analytics processing, and low-latency caching architectures.

##  Key Features

- **Distributed ID Generation**: Supports both Hash-based (MD5 + Base62) and Snowflake-inspired (distributed 64-bit ID) collision-resistant strategies.
- **Low-Latency Redirection**: Implements a read-through Redis cache that delivers sub-millisecond redirect latency.
- **Async Analytics Pipeline**: Decouples heavy analytics writes from the redirect "hot path" using Redis Streams and a dedicated background Worker service.
- **Real-time Analytics**: Tracks hourly click trends and provides detailed usage metrics via a dedicated endpoint.
- **Premium Dashboard**: A glassmorphic, interactive web interface built with React (or a robust single-page fallback for zero-build environments) to manage links and visualize data.
- **Fully Containerized**: Ready for production-grade deployment using Docker Compose with automated health checks and volume persistence.

##  Architecture

```mermaid
graph TD
    Client[Web Browser / Client] -->|Shorten / Redirect / Analytics| API[API Service - Node.js]
    API -->|Read-through Cache| Redis[(Redis Cache)]
    API -->|Write/Read Metadata| DB[(PostgreSQL)]
    API -->|Publish Events| Stream[Redis Streams]
    Stream -->|Consume Events| Worker[Worker Service - Node.js]
    Worker -->|Batch UPSERT| DB
    Worker -.->|Health Check| DB
```

##  Tech Stack

- **API/Worker**: Node.js, Express
- **Database**: PostgreSQL (Data persistence, metadata, analytics aggregation)
- **Cache**: Redis (Mapping cache, redirect optimization)
- **Message Broker**: Redis Streams (Event-driven analytics processing)
- **Monitoring**: k6 (Performance benchmarking)
- **Containerization**: Docker, Docker Compose

##  Getting Started

### Prerequisites

- Docker and Docker Desktop installed and running.
- (Optional) k6 for load testing.

### Installation & Deployment

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd Distributed-URL-Shortener-with-Collision-Resistant-ID-Generation
   ```

2. **Configure Environment**:
   Copy the example environment file and adjust values if needed:
   ```bash
   cp .env.example .env
   ```

3. **Spin up the services**:
   ```bash
   docker-compose up --build -d
   ```

4. **Access the Application**:
   - **Frontend Dashboard**: `http://localhost`
   - **API Base**: `http://localhost/api`

##  API Endpoints

### Shorten URL
- **Endpoint**: `POST /api/shorten`
- **Body**:
  ```json
  {
    "url": "https://example.com/very-long-path",
    "strategy": "snowflake",
    "expires_at": "2026-12-31T23:59:59Z"
  }
  ```
- **Strategies**: `hash` (Default), `snowflake`.

### Redirect
- **Endpoint**: `GET /:shortCode`
- **Behavior**: Returns `302 Found` with `Location` header. Includes `X-Cache-Status` (HIT/MISS) header.

### Analytics
- **Endpoint**: `GET /api/analytics/:shortCode`
- **Response**: Returns total click count and hourly breakdown.

##  Performance & Benchmarking

The system is designed for high concurrency. You can run the included load test using:

```bash
docker run --rm -i --network host grafana/k6 run - < k6.js
```

Refer to the [BENCHMARK.md](./BENCHMARK.md) for a detailed analysis of performance metrics and architectural trade-offs.

## 🛡️ License

This project is open-sourced under the MIT License.
