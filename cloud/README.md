# Online Course Platform — Cloud Computing Labs

Backend for an online course platform, split into two services that talk through **Kafka**,
packaged with **Docker** and deployed to **Kubernetes (Minikube)**.

## Architecture

```
 Student ──HTTP──▶ course-api (PRODUCER) ──writes──▶ Kafka topic "enrollment-events" ──reads──▶ notification-service (CONSUMER)
                       │                                                                              │
                       └───────────────────────────────▶  PostgreSQL  ◀──────────────────────────────┘
                          Users, Courses, Lessons, Enrollments            notifications, certificates
```

| Service | Role | What it does |
|---|---|---|
| `course-api` | Producer | REST API (Express + Sequelize). Auth, courses, lessons, enrollments. Publishes an event to Kafka when an enrollment is created, completed (progress = 100) or cancelled. |
| `notification-service` | Consumer | Reads events from Kafka. Saves a notification for every event and issues a **certificate** when a course is completed. Runs 2 replicas in the same consumer group. |
| `kafka` | Message broker | Single-node Kafka in KRaft mode. Topic `enrollment-events` with 3 partitions. |
| `postgres` | Database | PostgreSQL 16 with a persistent volume. |

### Events

| Event | Sent when | Consumer action |
|---|---|---|
| `ENROLLMENT_CREATED` | `POST /api/enrollments` | Saves a "welcome" notification (logged as an email) |
| `COURSE_COMPLETED` | `PATCH /api/enrollments/:id/progress` reaches 100 | Issues a certificate + notification |
| `ENROLLMENT_CANCELLED` | `DELETE /api/enrollments/:id` | Saves a cancellation notification |

The message key is the `enrollmentId`, so all events of one enrollment go to the same partition and are processed in order.
The consumer is **idempotent** (`ON CONFLICT DO NOTHING`), so a message delivered twice does not create a second certificate.

## Repository structure

```
├── course-api/              # producer service (Dockerfile inside)
├── notification-service/    # consumer service (Dockerfile inside)
└── k8s/                     # Kubernetes objects
    ├── 00-namespace.yaml
    ├── 01-configmap.yaml
    ├── 02-secret.yaml       # demo values only
    ├── 10-postgres.yaml     # PVC + Deployment + Service
    ├── 11-kafka.yaml        # Deployment + Service
    ├── 20-course-api.yaml   # Deployment + NodePort Service
    └── 21-notification-service.yaml  # Deployment (2 replicas)
```

## Requirements

- Docker Desktop
- Minikube and kubectl (`brew install minikube kubectl`)
- A Docker Hub account (images: `afyan/course-api`, `afyan/notification-service`)

## 1. Build and push the images (Lab 3)

```bash
docker login

# Builds for both Intel (amd64) and Apple Silicon (arm64) and pushes to Docker Hub
docker buildx build --platform linux/amd64,linux/arm64 -t afyan/course-api:1.0 --push ./course-api
docker buildx build --platform linux/amd64,linux/arm64 -t afyan/notification-service:1.0 --push ./notification-service
```

## 2. Start Minikube (Lab 4)

```bash
minikube start --memory=4096 --cpus=2
```

## 3. Deploy everything

```bash
kubectl apply -f k8s/
kubectl get pods -n online-course -w      # wait until all pods are Running and READY 1/1 (Ctrl+C to stop)
```

Create demo users and a published course:

```bash
kubectl exec -n online-course deploy/course-api -- npm run seed
```

Demo users (password `Password123`): `admin@demo.com`, `instructor@demo.com`, `student@demo.com`.

## 4. Test the producer → Kafka → consumer flow (Lab 5)

Open the API on `localhost:3000` (keep this terminal open):

```bash
kubectl port-forward -n online-course svc/course-api 3000:3000
```

In a second terminal:

```bash
# watch the consumers
kubectl logs -n online-course -l app=notification-service -f --prefix
```

In a third terminal:

```bash
# log in as the student
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student@demo.com","password":"Password123"}' | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')

# enroll → ENROLLMENT_CREATED
curl -s -X POST localhost:3000/api/enrollments \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"courseId":1}'

# finish the course → COURSE_COMPLETED (certificate)
curl -s -X PATCH localhost:3000/api/enrollments/1/progress \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"progress":100}'
```

Check what the consumer stored:

```bash
kubectl exec -n online-course deploy/postgres -- psql -U app -d online_course -c "SELECT * FROM notifications;"
kubectl exec -n online-course deploy/postgres -- psql -U app -d online_course -c "SELECT * FROM certificates;"
```

## Useful commands

```bash
kubectl get all -n online-course                                         # every object
kubectl logs -n online-course deploy/course-api                          # producer logs
kubectl scale -n online-course deploy/notification-service --replicas=3  # more consumers
kubectl exec -n online-course deploy/kafka -- /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group notification-service   # partitions per consumer
kubectl delete namespace online-course                                   # remove everything
```

## Run locally without Kubernetes

Each service has a `.env.example`. Copy it to `.env`, fill in the values, then `npm install && npm run dev`.
Set `KAFKA_ENABLED=false` in `course-api/.env` to run the API without Kafka.
