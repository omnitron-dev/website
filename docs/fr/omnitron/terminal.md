---
id: "fr/omnitron/terminal"
slug: "/fr/docs/omnitron/terminal"
title: "Espace de travail SSH"
description: "Onglets SSH multiples via Xec, avec clés d'hôte épinglées, autorisation en temps réel et sessions bornées partagées avec la CLI."
locale: "fr"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# Espace de travail SSH {#ssh-workspace}

Ouvrez **Espace de travail SSH** depuis la barre latérale, ou **SSH** sur un nœud enregistré. Chaque onglet crée un shell interactif indépendant à l'aide de l'identité SSH configurée pour ce nœud. L'espace de travail prend en charge la vue scindée, la recherche dans le terminal, les contrôles de police, la copie de sélection, un mode lecture seule local ainsi qu'une vérification avant de coller des sauts de ligne ou des caractères de contrôle.

Le service s'exécute sur un nœud maître avec une authentification et un audit adossés à PostgreSQL. Le démon détient la connexion SSH. Les identifiants restent sur le serveur. Le navigateur restitue le terminal grâce à xterm.js chargé à la demande ; la CLI utilise le même service RPC `OmnitronTerminal`. Xec gère l'authentification SSH, le transport protocolaire et le cycle de vie des canaux.

## Périmètre d'intégration {#integration-boundary}

La CLI Omnitron publiée utilise `SSHClient` de Xec issu de `@xec-sh/ssh`. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json) déclare `^0.13.10` pour les paquets SSH et Xec core. La [liste de vérification de mise en production](./release-readiness.md) explique comment qualifier une mise à jour du runtime avant de l'activer sur un contrôleur.

Le pilote de terminal utilise les API de sonde de clé d'hôte, `connect` et `requestShell` du client partagé. Sa référence de connexion expose les événements de cycle de vie ; l'exécution brute du transport reste privée. Les contrats de canal SSH et SFTP appartiennent à `@xec-sh/ssh`. Omnitron gère l'autorisation de session, la sélection de la cible, la taille du PTY, le séquençage des entrées et la rétention des sorties. Il n'ajoute pas de second client protocolaire et ne duplique pas le cycle de vie d'authentification et de requêtes de Xec.

Les commandes automatisées et les téléversements utilisent l'adaptateur d'exécution de Xec Core. Les téléversements en masse disposent d'un moteur distinct afin que l'arrêt d'un transfert ne puisse pas fermer les connexions de contrôle. Les tunnels maillés détiennent des baux dans le pool du paquet SSH : les limites d'inactivité ou de durée de vie ne peuvent pas fermer une connexion ayant un bail actif. Une fois le dernier tunnel fermé, la récupération normale reprend. Un échec de fermeture de tunnel est renvoyé à son propriétaire ; il n'est pas signalé comme un nettoyage réussi. Les sessions de terminal interactives conservent leurs propres limites de session détaillées ci-dessous au lieu d'hériter de la politique d'inactivité d'un pool d'automatisation.

## Utilisation des onglets {#working-with-tabs}

Le fil d'Ariane identifie l'espace de travail sans dupliquer le titre de la page. Le sélecteur de nœud et **Nouvel onglet SSH** restent visibles ; **Actions de l'espace de travail** regroupe la vérification de clé d'hôte, la commande CLI équivalente et la piste d'audit.

Le contrôle de disposition affiche **1 volet** par défaut : seul l'onglet sélectionné est affiché. Sélectionner **2 volets** active explicitement la vue scindée, affichant l'onglet sélectionné ainsi que la session paire associée. Basculer entre les deux volets visibles inverse la sélection active au sein de cette paire sans faire entrer un troisième onglet ; donner le focus au volet secondaire l'active proprement, tandis que seul le volet principal ou unique prend automatiquement le focus clavier au montage ou lors d'un changement de disposition. Chaque volet est étiqueté avec son nom d'onglet stable. L'espace de travail répartit l'espace disponible entre les deux sessions : côte à côte lorsque la zone de contenu fait au moins 960 px de large, empilées sinon. Les deux volets restent à l'intérieur de la fenêtre. La fermeture jusqu'à un seul onglet réinitialise la disposition à un volet. L'historique défile dans chaque terminal, et le redimensionnement de la fenêtre ou de la barre latérale met à jour les dimensions du PTY distant. Les onglets restent connectés lorsque vous suivez la navigation de la Console, y compris le fil d'Ariane.

Chaque volet expose le mode de saisie, la recherche et un menu **Actions du terminal**. **LECTURE** désactive la saisie locale au clavier et le collage ; cela ne modifie pas les permissions du compte distant. La recherche s'ouvre avec la loupe ou **Ctrl/⌘ + Maj + F**. Utilisez **Entrée** pour l'occurrence suivante, **Maj + Entrée** pour l'occurrence précédente et **Échap** pour revenir au shell. Le menu d'actions propose la copie de sélection et des tailles de texte de 10 à 24 px, avec une réinitialisation à 14 px. Chaque onglet dispose de son propre bouton de fermeture. La touche **Suppr** sur un onglet ayant le focus demande la même action. Une session en cours nécessite une confirmation mentionnant sa cible, y compris lorsque son onglet est inactif. Une session déjà signalée comme fermée est supprimée localement sans autre confirmation ni appel RPC. Si le shell se termine pendant que la confirmation est ouverte, l'action en attente devient un nettoyage local de l'onglet. La fermeture de l'onglet actif sélectionne son voisin ; la fermeture du dernier onglet replace le focus sur **Nouvel onglet SSH**. Les numéros d'onglet restent stables lorsqu'un autre onglet est supprimé.

## Retours de connexion et de fermeture {#connection-and-closure-feedback}

**Nouvel onglet SSH** crée immédiatement un onglet en attente. Il indique le nom du nœud et l'identité SSH, affiche le temps d'attente écoulé et reste réactif pendant que le démon ouvre le shell. Il n'y a ni pourcentage inventé ni étape factice de négociation. Basculer vers un autre onglet conserve cette sélection lorsque la nouvelle connexion aboutit. Les demandes d'ouverture en double sont bloquées jusqu'à ce que la tentative se termine.

Une connexion rejetée affiche la raison dans son onglet et propose **Réessayer la connexion**. Un dépassement de délai de transport affiche à la place **non confirmée** : l'opération distante peut malgré tout avoir eu lieu. Les shells non rattachés sont soumis au délai d'expiration de déconnexion client du démon ; l'échec d'une requête du navigateur ne constitue pas une preuve de fermeture. L'échec de la découverte du nœud ou de la politique dispose d'une nouvelle tentative distincte et ne laisse pas d'état de chargement permanent.

Les volets fermés conservent leur historique de défilement, la raison de sortie et le code de sortie lorsqu'ils sont disponibles. Après un échec de lecture/écriture, la saisie s'arrête immédiatement et la Console demande la fermeture. La session apparaît comme **État inconnu** jusqu'à ce que cette fermeture soit acquittée. Un échec de fermeture manuelle conserve l'onglet et la boîte de dialogue de confirmation, avec une raison visible et une option pour réessayer. Une fermeture réussie supprime l'onglet. Le mode de saisie en lecture seule ne prévaut pas sur une session fermée ou une connexion indisponible.

## Vérifier l'hôte avant la connexion {#verify-the-host-before-connecting}

1. Enregistrez un nœud avec son nom d'hôte SSH, son port, son utilisateur et son identifiant à l'aide des [commandes de nœuds](./cli.md#nodes-infrastructure-machines).
2. Ouvrez **Actions de l'espace de travail** (les points de suspension à côté du sélecteur de nœud), puis sélectionnez **Vérifier la clé d'hôte**. Le démon observe la clé du serveur lors d'une négociation sans authentification.
3. Comparez l'empreinte SHA256 avec une source de confiance indépendante, telle que la console de provisionnement de l'hôte. Pour un hôte OpenSSH, un administrateur peut exécuter :

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Saisissez l'empreinte vérifiée pour enregistrer la confiance, puis sélectionnez **Nouvel onglet SSH**.

Une empreinte observée ne constitue pas une preuve de l'identité de l'hôte. La vérification ne doit pas consister à copier une clé depuis la même connexion réseau non fiable. Le remplacement d'une empreinte épinglée utilise l'empreinte précédente comme condition de comparaison et d'échange (compare-and-swap) et ferme les sessions pour ce nœud. Une empreinte épinglée s'applique à l'hôte, au port et au nom d'utilisateur enregistrés ; modifier cette cible nécessite une nouvelle vérification.

La même empreinte enregistrée protège les commandes automatisées, les téléversements de fichiers et le tunnelage maillé. Pour une cible d'automatisation non épinglée, Xec peut utiliser une entrée `known_hosts` de confiance existante sur le contrôleur. Les sessions interactives exigent une empreinte d'enregistrement vérifiée. Une pile qui sélectionne un autre compte SSH ou un autre port doit fournir ses propres identifiants.

Lors du remplacement d'un hôte, d'un port SSH ou d'un compte enregistré, fournissez ou effacez explicitement ses identifiants dans la même mise à jour. Si l'enregistrement des nouveaux identifiants échoue, l'enregistrement de remplacement reste sans identifiants actifs. Relancez la mise à jour sur cet enregistrement et vérifiez l'empreinte de son hôte avant utilisation. Une commande distante déjà distribuée peut encore se terminer après un changement de confiance.

Les empreintes épinglées sont stockées dans le magasin d'état SQLite du démon. L'ouverture d'un terminal exige une correspondance exacte de l'empreinte épinglée avant l'authentification. Le sondage de clé d'hôte et l'ouverture de terminal utilisent le cycle de vie borné de connexion et de demande de shell de Xec. Les pools d'adaptateurs SSH maintiennent séparées les politiques de clés d'hôte distinctes et les préservent lors de la reconnexion.

## Flux de travail CLI équivalent {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Le sélecteur de nœud accepte un nom ou un identifiant enregistré. `Ctrl+]` ferme le terminal CLI et rétablit les paramètres locaux du terminal. **Copier la commande CLI** dans la Console produit la même commande de nœud.

Le listage et la fermeture des terminaux sont limités à l'identité propriétaire de l'appelant. Les sessions CLI locales appartiennent à l'identité du démon local autorisée par le système d'exploitation ; les sessions de navigateur appartiennent au compte humain et à sa session authentifiée spécifique. Une autre connexion via navigateur, même pour le même compte, ne peut pas lire ni contrôler un terminal existant.

## Durée de vie et limites de session {#session-lifetime-and-limits}

| Paramètre | Valeur par défaut |
| --- | --- |
| Activé | `true` sur un maître |
| Sessions actives sur l'ensemble du démon | 32 |
| Sessions actives par propriétaire | 8 |
| Inactivité sans saisie | 15 minutes |
| Durée de vie absolue | 8 heures |
| Aucune lecture de sortie par le client | 90 secondes |
| Sortie conservée sur le serveur par session | 256 KiB |
| Lecture maximale de sortie | 64 KiB |
| Entrée maximale par RPC | 8 KiB |
| Rétention des sessions fermées | 60 secondes |

Configurez la politique dans la configuration du démon :

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Les compteurs doivent être des entiers positifs ; les bornes supérieures prises en charge sont de 128 à l'échelle du démon et de 32 par propriétaire. `enabled: false` désactive la création de terminaux. Compilez et redémarrez le démon pour appliquer un nouveau code backend ou une nouvelle configuration de démarrage ; une reconstruction du frontend seule n'enregistre pas les nouveaux services RPC.

La sortie transite sous forme d'octets en base64 avec un curseur d'octets absolu, préservant les frontières UTF-8 et les protocoles de terminal. Un lecteur lent reçoit un décompte explicite d'octets abandonnés. `hasMore` permet au client de vider la sortie conservée après la fermeture d'un shell. Les entrées sont séquencées et dédupliquées ; un échec d'écriture ambigu ferme la session au lieu de rejouer une commande.

La fermeture d'une session est idempotente après l'expiration de son état conservé sur le serveur, afin qu'un ancien onglet puisse toujours être supprimé. Cette opération requiert toujours l'autorité d'administrateur actuelle. Une session active appartenant à une autre connexion reste inaccessible.

## Autorisation et audit {#authorization-and-audit}

SSH exige le rôle d'administrateur et une session humaine active, ou l'identité locale de confiance via socket Unix. Un `service_role` machine ne peut pas ouvrir de terminal interactif. Le démon revérifie l'autorisation et la propriété à chaque méthode ; son balayage toutes les deux secondes ferme également les sessions révoquées, les cibles supprimées et les shells expirés.

La confiance envers l'hôte et l'ouverture de terminal nécessitent une écriture d'audit avant de poursuivre. L'audit enregistre l'identité de la cible, la propriété et les événements de cycle de vie. Il n'enregistre délibérément ni les commandes, ni la sortie du terminal, ni les mots de passe, ni les éléments de clé. Utilisez **Audit** ou `omnitron audit --resource terminal`. Un audit de durée de vie de session n'est pas une transcription du shell.

Utilisez HTTPS en dehors de la boucle locale (loopback). xterm.js s'exécute sans ouverture automatique d'URL ni écriture dans le presse-papiers OSC 52. Le collage multiligne ou contenant des caractères de contrôle nécessite une vérification. **Lecture seule** désactive la saisie pour ce volet ; il s'agit d'un contrôle d'ergonomie local, et non d'une permission serveur distincte. Le shell distant conserve l'intégralité des droits système de l'utilisateur SSH enregistré.

## Ce qui persiste {#what-persists}

Les onglets et leur sortie survivent à la navigation dans la Console actuelle. Ils ne survivent pas à un rechargement du navigateur ni à un redémarrage du démon. La fermeture du navigateur met fin à la session après le délai d'expiration de déconnexion. Aucune commande n'est rejouée automatiquement et aucun shell n'est rattaché automatiquement. Utilisez un multiplexeur de terminal distant lorsque la charge de travail elle-même doit survivre à une connexion.

Cet espace de travail fournit des shells PTY interactifs. Le transfert de fichiers, la configuration d'hôte rebond (jump-host), le transfert d'agent SSH, les sessions partagées et l'enregistrement durable des sessions ne sont pas exposés ici. Ils nécessitent une conception distincte des permissions et du cycle de vie avant d'être ajoutés.

Consultez [Accès à la Console](./access.md), [Recommandations de sécurité Xterm](https://xtermjs.org/docs/guides/security/) et [Inspection d'empreintes OpenSSH](https://man.openbsd.org/ssh-keygen.1).
