---
sidebar_position: 1
id: "fr/titan/best-practices/structuring-services"
slug: "/fr/docs/titan/best-practices/structuring-services"
title: "Structuration des services"
description: "Comment dimensionner, organiser et composer les services à mesure que la base de code grandit."
locale: "fr"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Structuration des services {#structuring-services}

Un service est l'unité de comportement. Un module est l'unité de
composition. Trouvez les bonnes tailles et la base de code évolue sans peine ; trompez-vous et elle se grippe.

## Dimensionner un service selon son contexte délimité {#size-a-service-by-its-bounded-context}

Un service doit correspondre à un *contexte délimité* (*bounded context*) — un domaine cohérent de signification métier. Pas une table de base de données, pas un point de terminaison HTTP, pas un écran. Un contexte délimité.

| Mauvais dimensionnement                     | Mieux                             |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService` (une table)             | `UsersService` (le concept d'utilisateur) |
| `LoginEndpointService` (une route)          | `AuthService` (l'authentification en général) |
| `OrderListPageService` (un écran)           | `OrdersService` (les commandes en général) |

Un service trop petit noie la base de code sous du code répétitif de coordination. Un service trop grand devient difficile à tester et à refactoriser.

Règle empirique : 5 à 15 méthodes `@Public` est une taille saine. Au-delà de 20, commencez à découper.

## Appels entre applications {#calls-across-applications}

Au sein d'un même processus, injectez le service. Entre applications Titan, exposez un service Netron versionné et appelez son interface typée via le client Netron. Définissez la politique d'autorisation sur la méthode du service une seule fois. Le service évalue la même politique pour les appelants navigateur, CLI et service. Accordez l'accès en fonction de l'identité authentifiée de chaque appelant.

Utilisez un transport Netron adapté à la connexion. Par exemple, un navigateur peut utiliser HTTP pour une requête et WebSocket pour un abonnement. Netron gère la négociation (*handshake*), l'invocation de méthode et l'encadrement des événements sur ces connexions. Lorsque vous intégrez un fournisseur avec son propre protocole réseau, gardez ce client dans l'adaptateur du fournisseur et exposez l'opération applicative via Netron. [Transports Netron](../netron/transports.md)

## Regrouper les services en modules par domaine, et non par couche {#group-services-into-modules-by-domain-not-by-layer}

**Incorrect** — par couche :

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

Le « module de contrôleurs » n'a aucune cohérence — il regroupe des fonctionnalités sans lien entre elles simplement parce qu'elles partagent un nom de couche.

**Correct** — par domaine :

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Désormais, `UsersModule` est autonome. Le refactoriser n'affecte aucun code sans rapport.

## Garder les méthodes `@Public` courtes {#keep-public-methods-small}

Une méthode `@Public` est un contrat réseau (*wire contract*). Elle doit :

- Recevoir une entrée typée (validée à la frontière).
- Déléguer le traitement à des assistants privés.
- Retourner une sortie typée.

La majeure partie de la logique doit résider dans des méthodes privées ou dans des assistants injectés (dépôts, validateurs, calculateurs). La méthode `@Public` n'est qu'une coquille.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

La lecture de la méthode `@Public` donne au lecteur le contrat réseau et le flux de haut niveau. Les assistants fournissent les détails.

## Éviter autant que possible les appels de service à service dans le même processus {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Deux services dans le même processus peuvent s'appeler directement via l'injection de dépendances (DI). C'est possible — mais cela peut masquer un couplage. Deux modèles à privilégier :

- **Dépôt partagé.** Si `UsersService` et `OrdersService` ont tous deux besoin de rechercher des utilisateurs, tous deux injectent `UsersRepository`. Ils n'ont pas besoin de `UsersService` lui-même.
- **Événements de domaine.** Si `OrdersService` doit réagir à une modification d'utilisateur, abonnez-le à `user.updated` plutôt que d'appeler directement `UsersService`.

Ces approches réduisent les dépendances directes entre services et facilitent (plus tard) la séparation en processus distincts.

## Utiliser généreusement des fournisseurs privés au module {#use-module-private-providers-liberally}

Un fournisseur déclaré dans `providers` mais absent de `exports` est invisible pour les autres modules. Utilisez cela pour :

- Les dépôts internes (`UsersRepository`).
- Les validateurs (`UsersValidator`).
- Les mappeurs (`UsersDtoMapper`).
- Les assistants utilisés par l'API publique mais dont personne d'autre n'a besoin.

Des surfaces d'exportation plus petites signifient moins de couplage.

## Éviter le modèle « un service hérite d'un service » {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Deux problèmes :

- **Couplage caché.** Une modification dans `BaseService` affecte chaque sous-classe.
- **Confusion d'injection de dépendances.** Qu'est-ce qui est injecté dans `BaseService` ? La même chose ou des éléments différents selon la sous-classe ?

Privilégiez la composition : extrayez la logique partagée dans un service assistant et injectez-le.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Anti-modèles {#anti-patterns}

- **Services divins (*God services*).** Un unique `AppService` avec 30 méthodes couvrant tous les domaines. Toujours découpable.
- **Services anémiques.** Un service qui se résume à une méthode déléguant à un seul appel de dépôt. Intégrez l'appel directement (*inline*) ; le service n'apporte aucune valeur.
- **Accès direct à la base de données dans les méthodes `@Public`.** Couple le contrat réseau au schéma. Utilisez un dépôt (même minimaliste).
- **État dans des services singleton.** L'état d'instance est partagé entre tous les appels. Déplacez-le soit dans un service de portée `Request`, soit en base de données.
