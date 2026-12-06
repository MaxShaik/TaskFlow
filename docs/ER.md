# ER-диаграмма

```mermaid
erDiagram
    User ||--o{ WorkspaceMember : participates
    Workspace ||--o{ WorkspaceMember : includes
    Workspace ||--o{ Project : contains
    Project ||--o{ Task : contains
    User ||--o{ Task : creates
    User o|--o{ Task : assigned
    User {
        Int id PK
        String email UK
        String name
        String passwordHash
        Role role
        DateTime createdAt
    }
    Workspace {
        Int id PK
        String name UK
        String description
        DateTime createdAt
    }
    WorkspaceMember {
        Int workspaceId PK,FK
        Int userId PK,FK
        DateTime joinedAt
    }
    Project {
        Int id PK
        Int workspaceId FK
        String name
        String description
        DateTime createdAt
    }
    Task {
        Int id PK
        Int projectId FK
        Int creatorId FK
        Int assigneeId FK "nullable"
        String title
        String description
        TaskStatus status
        Priority priority
        DateTime dueAt "nullable"
        String sourceLinks
        String resultUrl
        String notes
        DateTime createdAt
        DateTime updatedAt
        DateTime completedAt "nullable"
    }
```

PK — первичный ключ; FK — внешний ключ; UK — уникальное ограничение. В WorkspaceMember составной PK (workspaceId, userId). В Project пара (workspaceId, name) уникальна. У задачи ровно один проект и постановщик, исполнитель может отсутствовать. User и Workspace связаны многие-ко-многим через WorkspaceMember. Проверка принадлежности исполнителя пространству выполняется в сервисном слое в транзакции Serializable. Удаление участника блокируется, пока на него назначены задачи данного пространства.
