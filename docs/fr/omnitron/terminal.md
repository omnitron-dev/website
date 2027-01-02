---
id: "fr/omnitron/terminal"
slug: "/fr/docs/omnitron/terminal"
title: "Espace de travail SSH"
description: "Plusieurs onglets SSH via Xec, avec clés d'hôte épinglées, autorisation en direct et sessions bornées partagées avec la CLI."
locale: "fr"
canonicalId: "omnitron/terminal"
canonicalSha256: "3bd36610a802b066"
---

# Espace de travail SSH {#ssh-workspace}

Ouvrez **Espace de travail SSH** depuis la barre latérale, ou **SSH** sur un nœud enregistré. Chaque onglet crée un shell interactif indépendant utilisant l'identité SSH configurée pour ce nœud. L'espace de travail prend en charge la vue fractionnée, la recherche dans le terminal, les réglages de police, la copie de la sélection, un mode lecture seule local et la vérification avant le collage de sauts de ligne ou de caractères de contrôle.

Le service s'exécute sur un nœud maître avec une authentification et un audit reposant sur PostgreSQL. Le démon détient la connexion SSH. Les identifiants restent sur le serveur. Le navigateur affiche le terminal via xterm.js chargé à la demande ; la CLI utilise le même service RPC `OmnitronTerminal`. Xec gère l'authentification SSH, le transport protocolaire et le cycle de vie du canal.

## Périmètre d'intégration {#integration-boundary}

La CLI Omnitron publiée utilise le client `SSHClient` de Xec issu de `@xec-sh/ssh`. [Omnitron 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/package.json) déclare `^0.13.11` pour les paquets SSH et Xec principaux. La [liste de contrôle de version](./release-readiness.md) explique comment qualifier une mise à jour de l'environnement d'exécution avant de l'activer sur un contrôleur.

Le pilote de terminal utilise la sonde de clé d'hôte ainsi que les API `connect` et `requestShell` du client partagé. Sa référence de connexion expose les événements de cycle de vie ; l'exécution brute du transport reste privée. Les contrats de canal SSH et SFTP appartiennent à `@xec-sh/ssh`. Omnitron gère l'autorisation des sessions, la sélection de la cible, la taille du PTY, le séquencement des entrées et la rétention des sorties. Il n'ajoute pas de second client protocolaire et ne duplique pas l'authentification ni le cycle de vie des requêtes de Xec.

Les commandes automatisées et les téléversements utilisent l'adaptateur d'exécution de Xec Core. Les téléversements en masse disposent d'un moteur distinct afin que l'arrêt d'un transfert ne puisse pas fermer les connexions de contrôle. Les tunnels maillés détiennent des baux dans le pool du paquet SSH : les limites d'inactivité ou de durée de vie ne peuvent pas fermer une connexion ayant un bail actif. Une fois le dernier tunnel fermé, la récupération normale reprend. Un échec de fermeture de tunnel est renvoyé à son propriétaire ; il n'est pas signalé comme un nettoyage réussi. Les sessions de terminal interactif conservent leurs propres limites de session ci-dessous plutôt que d'hériter de la politique d'inactivité d'un pool d'automatisation.

## Utilisation des onglets {#working-with-tabs}

Le fil d'Ariane identifie l'espace de travail sans dupliquer le titre de page. Le sélecteur de nœud et **Nouvel onglet SSH** restent visibles ; **Actions de l'espace de travail** regroupe la vérification de clé d'hôte, la commande CLI équivalente et le journal d'audit.

Le contrôle de disposition affiche **1 volet** par défaut : seul l'onglet sélectionné est affiché. Sélectionner **2 volets** active explicitement la vue fractionnée, affichant l'onglet sélectionné et la session associée qui lui est jumelée. Basculer entre les deux volets visibles inverse la sélection active au sein de cette paire sans faire intervenir un troisième onglet ; donner le focus au volet secondaire l'active proprement, tandis que seul le volet principal ou unique prend automatiquement le focus clavier au montage ou lors d'un changement de disposition. Chaque volet porte le nom stable de son onglet. L'espace de travail répartit l'espace disponible entre les deux sessions : côte à côte lorsque la zone de contenu fait au moins 960 px de large, superposés sinon. Les deux volets restent à l'intérieur de la fenêtre. Réduire le nombre d'onglets à un seul réinitialise la disposition sur un volet. L'historique défile à l'intérieur de chaque terminal, et le redimensionnement de la fenêtre ou de la barre latérale met à jour les dimensions du PTY distant. Les onglets restent connectés lors de la navigation dans la Console, y compris via le fil d'Ariane.

Chaque volet expose le mode de saisie, la recherche et un menu **Actions du terminal**. **READ** désactive la saisie clavier locale et le collage ; cela ne modifie pas les permissions du compte distant. La recherche s'ouvre avec la loupe ou **Ctrl/⌘ + Maj + F**. Utilisez **Entrée** pour l'occurrence suivante, **Maj + Entrée** pour l'occurrence précédente et **Échap** pour revenir au shell. Le menu d'actions propose la copie de la sélection et des tailles de texte de 10 à 24 px, avec une réinitialisation à 14 px. Chaque onglet dispose de son propre bouton de fermeture. La touche **Suppr** sur un onglet ayant le focus demande la même action. Une session en cours nécessite une confirmation nommant sa cible, y compris lorsque son onglet est inactif. Une session déjà signalée comme fermée est supprimée localement sans nouvelle confirmation ni appel RPC. Si le shell se termine pendant que la confirmation est ouverte, l'action en attente devient un nettoyage local de l'onglet. Fermer l'onglet actif sélectionne son voisin ; fermer le dernier onglet replace le focus sur **Nouvel onglet SSH**. Les numéros d'onglets restent stables lorsqu'un autre onglet est supprimé.

## Retour d'état sur la connexion et la fermeture {#connection-and-closure-feedback}

**Nouvel onglet SSH** crée immédiatement un onglet en attente. Il indique le nœud et l'identité SSH, affiche le temps d'attente écoulé et reste réactif pendant que le démon ouvre le shell. Il n'y a ni pourcentage inventé ni étape factice de négociation. Passer à un autre onglet conserve cette sélection lorsque la nouvelle connexion aboutit. Les demandes d'ouverture en double sont bloquées jusqu'au retour de la tentative.

Une connexion refusée affiche la raison dans son onglet et propose **Réessayer la connexion**. Un dépassement de délai de transport indique plutôt **unconfirmed** : l'opération distante a peut-être tout de même eu lieu. Les shells non rattachés sont soumis au délai d'expiration de déconnexion client du démon ; l'échec d'une requête du navigateur ne constitue pas une preuve de fermeture. Un échec de découverte des nœuds ou des politiques dispose d'une action de réessai distincte et ne laisse pas d'état de chargement permanent.

Les volets fermés conservent leur historique de défilement, la raison de sortie et le code de sortie lorsqu'ils sont disponibles. Après un échec de lecture/écriture, la saisie s'arrête immédiatement et la Console demande la fermeture. La session apparaît comme **État inconnu** jusqu'à ce que cette fermeture soit acquittée. Un échec de fermeture manuelle conserve l'onglet et la boîte de dialogue de confirmation, avec une raison visible et une option de réessai. Une fermeture réussie supprime l'onglet. Le mode de saisie en lecture seule ne prévaut pas sur une session fermée ou une connexion indisponible.

## Vérifier l'hôte avant la connexion {#verify-the-host-before-connecting}

1. Enregistrez un nœud avec son nom d'hôte SSH, son port, son utilisateur et son identifiant à l'aide des [commandes de nœud](./cli.md#nodes-infrastructure-machines).
2. Ouvrez **Actions de l'espace de travail** (les points de suspension à côté du sélecteur de nœud), puis sélectionnez **Vérifier la clé d'hôte**. Le démon observe la clé du serveur lors d'une négociation sans authentification.
3. Comparez l'empreinte SHA256 avec une source fiable indépendante, telle que la console de provisionnement de l'hôte. Pour un hôte OpenSSH, un administrateur peut exécuter :

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Saisissez l'empreinte vérifiée pour enregistrer la confiance, puis sélectionnez **Nouvel onglet SSH**.

Une empreinte observée ne constitue pas une preuve de l'identité de l'hôte. La vérification ne doit pas consister à copier une clé depuis la même connexion réseau non fiable. Le remplacement d'une clé épinglée utilise l'épinglage précédent comme condition compare-and-swap et ferme les sessions associées à ce nœud. Un épinglage s'applique à l'hôte, au port et au nom d'utilisateur enregistrés ; modifier cette cible nécessite une nouvelle vérification.

La même empreinte enregistrée protège les commandes automatisées, les téléversements de fichiers et le tunneling maillé. Pour une cible d'automatisation non épinglée, Xec peut utiliser une entrée `known_hosts` fiable existante sur le contrôleur. Les sessions interactives exigent un épinglage d'enregistrement vérifié. Une pile qui sélectionne un autre compte ou port SSH doit fournir ses propres identifiants.

Lors du remplacement d'un hôte, d'un port SSH ou d'un compte enregistré, fournissez ou effacez explicitement ses identifiants dans la même mise à jour. Si l'enregistrement des nouveaux identifiants échoue, l'enregistrement de remplacement reste sans identifiants actifs. Réessayez la mise à jour sur cet enregistrement et vérifiez l'empreinte de l'hôte avant utilisation. Une commande distante déjà expédiée peut encore se terminer après un changement de confiance.

Les clés épinglées sont stockées dans le magasin d'état SQLite du démon. L'ouverture d'un terminal exige une correspondance exacte de l'épinglage avant l'authentification. Le sondage de clé d'hôte et l'ouverture de terminal utilisent le cycle de vie borné de connexion et de demande de shell de Xec. Les pools d'adaptateurs SSH maintiennent séparées les politiques de clé d'hôte distinctes et les préservent lors de la reconnexion.

## Flux de travail CLI équivalent {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Utilisez `--expect <fingerprint>` dans les vérifications non interactives pour exiger l'identifiant complet du nœud enregistré ainsi que la concordance entre les empreintes SHA256 observée et de confiance. Le sélecteur de nœud accepte un nom ou un identifiant enregistré. `Ctrl+]` ferme le terminal CLI et restaure les paramètres du terminal local. **Copier la commande CLI** dans la Console produit la même commande de nœud.

Le listage et la fermeture des terminaux sont limités à l'identité propriétaire de l'appelant. Les sessions CLI locales appartiennent à l'identité locale du démon autorisée par le système d'exploitation ; les sessions navigateur appartiennent au compte humain et à sa session authentifiée spécifique. Une autre connexion via navigateur, même pour le même compte, ne peut pas lire ni contrôler un terminal existant.

## Durée de vie et limites de session {#session-lifetime-and-limits}

| Paramètre | Valeur par défaut |
| --- | --- |
| Activé | `true` sur un nœud maître |
| Sessions actives sur l'ensemble du démon | 32 |
| Sessions actives par propriétaire | 8 |
| Inactivité sans saisie | 15 minutes |
| Durée de vie absolue | 8 heures |
| Absence de lecture de sortie par le client | 90 secondes |
| Sortie conservée côté serveur par session | 256 KiB |
| Lecture maximale de sortie | 64 KiB |
| Entrée maximale par RPC | 8 KiB |
| Rétention d'une session fermée | 60 secondes |

Personnalisez `TerminalPolicy` par programmation via `IDaemonConfig.terminal` (par exemple dans `DaemonStartOptions` ; `terminal` n'est pas lu depuis `omnitron.config.ts` ni `~/.omnitron/config.json`) :

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Les compteurs doivent être des entiers positifs ; les bornes supérieures prises en charge sont de 128 pour l'ensemble du démon et 32 par propriétaire. `enabled: false` désactive la création de terminaux. Compilez et redémarrez le démon pour appliquer du nouveau code backend ou une configuration de démarrage ; une reconstruction du frontend seule n'enregistre pas les nouveaux services RPC.

La sortie transite sous forme d'octets en base64 avec un curseur d'octets absolu, préservant les frontières UTF-8 et les protocoles de terminal. Un lecteur lent reçoit un décompte explicite des octets perdus. `hasMore` permet au client de vider la sortie conservée après la fermeture d'un shell. L'entrée est séquencée et dédupliquée ; un échec d'écriture ambigu ferme la session au lieu de rejouer une commande.

La fermeture d'une session est idempotente après l'expiration de son état conservé sur le serveur, afin qu'un ancien onglet puisse toujours être supprimé. Cette opération exige toujours des droits d'administrateur valides. Une session active détenue par une autre connexion reste inaccessible.

## Autorisation et audit {#authorization-and-audit}

SSH requiert le rôle d'administrateur et une session humaine en cours, ou l'identité locale de confiance sur socket Unix. Un rôle machine `service_role` ne peut pas ouvrir de terminal interactif. Le démon revérifie l'autorisation et la propriété à chaque appel de méthode ; son balayage toutes les deux secondes ferme également les sessions révoquées, les cibles supprimées et les shells expirés.

La confiance envers l'hôte et l'ouverture d'un terminal exigent une écriture d'audit avant de poursuivre. L'audit enregistre l'identité de la cible, la propriété et les événements de cycle de vie. Il n'enregistre délibérément ni les commandes, ni la sortie du terminal, ni les mots de passe, ni les éléments de clé. Utilisez **Audit** ou `omnitron audit --resource terminal`. Un audit de la durée de vie d'une session n'est pas une transcription du shell.

Utilisez HTTPS en dehors de la boucle locale (loopback). xterm.js s'exécute sans ouverture automatique d'URL ni écriture dans le presse-papiers OSC 52. Le collage multiligne ou contenant des caractères de contrôle nécessite une validation. **Lecture seule** désactive la saisie pour ce volet ; il s'agit d'un contrôle d'ergonomie local, et non d'une permission serveur distincte. Le shell distant conserve tous les droits système de l'utilisateur SSH enregistré.

## Ce qui persiste {#what-persists}

Les onglets et leur sortie survivent à la navigation au sein de la Console actuelle. Ils ne survivent ni à un rechargement du navigateur ni à un redémarrage du démon. Fermer le navigateur met fin à la session après le délai d'expiration de déconnexion. Aucune commande n'est rejouée automatiquement et aucun shell n'est rattaché automatiquement. Utilisez un multiplexeur de terminal distant lorsque la charge de travail doit elle-même survivre à une connexion.

Cet espace de travail fournit des shells PTY interactifs. Le transfert de fichiers, la configuration d'hôtes de rebond, le transfert d'agent SSH, les sessions partagées et l'enregistrement durable des sessions ne sont pas exposés ici. Ils nécessitent une conception distincte des permissions et du cycle de vie avant d'être ajoutés.

Consultez [Accès à la Console](./access.md), les [recommandations de sécurité Xterm](https://xtermjs.org/docs/guides/security/) et l'[inspection d'empreinte OpenSSH](https://man.openbsd.org/ssh-keygen.1).
