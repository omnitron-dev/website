---
id: "fr/omnitron/terminal"
slug: "/fr/docs/omnitron/terminal"
title: "Espace de travail SSH"
description: "Onglets SSH multiples via Xec, avec clés d'hôte épinglées, autorisation en direct et sessions bornées partagées avec la CLI."
locale: "fr"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# Espace de travail SSH {#ssh-workspace}

Ouvrez **SSH workspace** depuis la barre latérale ou **SSH** sur un nœud enregistré. Chaque onglet crée un shell interactif indépendant à l'aide de l'identité SSH configurée pour ce nœud. L'espace de travail prend en charge l'affichage scindé, la recherche dans le terminal, les contrôles de police, la copie de sélection, un mode lecture seule local et une vérification avant le collage de sauts de ligne ou de caractères de contrôle.

Le service s'exécute sur un nœud maître avec authentification et audit adossés à PostgreSQL. Le daemon détient la connexion SSH. Les identifiants restent sur le serveur. Le navigateur effectue le rendu du terminal via xterm.js chargé paresseusement ; la CLI utilise le même service RPC `OmnitronTerminal`. Xec gère l'authentification SSH, le transport protocolaire et le cycle de vie des canaux.

## Frontière d'intégration {#integration-boundary}

La CLI Omnitron publiée utilise le `SSHClient` de Xec issu de `@xec-sh/ssh`. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json) déclare `^0.13.10` pour les paquets SSH et Xec Core. La [liste de contrôle de publication](./release-readiness.md) explique comment qualifier une mise à jour du runtime avant de l'activer sur un contrôleur.

Le pilote de terminal utilise les API de sonde de clé d'hôte, `connect` et `requestShell` du client partagé. Sa référence de connexion expose les événements de cycle de vie ; l'exécution brute du transport reste privée. Les contrats de canal SSH et SFTP appartiennent à `@xec-sh/ssh`. Omnitron gère l'autorisation de session, la sélection de cible, la taille du PTY, le séquencement des entrées et la rétention des sorties. Il n'ajoute pas de second client protocolaire et ne duplique pas le cycle de vie d'authentification et de requête de Xec.

Les commandes automatisées et les téléversements utilisent l'adaptateur d'exécution de Xec Core. Les téléversements en masse possèdent un moteur distinct afin que l'arrêt d'un transfert ne puisse pas fermer les connexions de contrôle. Les tunnels de maillage détiennent des baux dans le pool du paquet SSH : les limites d'inactivité ou de durée de vie ne peuvent pas fermer une connexion ayant un bail actif. Une fois le dernier tunnel fermé, la récupération normale reprend. Une fermeture de tunnel en échec est renvoyée à son propriétaire ; elle n'est pas signalée comme un nettoyage réussi. Les sessions de terminal interactives conservent leurs propres limites de session ci-dessous plutôt que d'hériter de la politique d'inactivité d'un pool d'automatisation.

## Travailler avec les onglets {#working-with-tabs}

Le fil d'Ariane identifie l'espace de travail sans titre de page en double. Le sélecteur de nœud et **New SSH tab** restent visibles ; **Workspace actions** contient la vérification de clé d'hôte, la commande CLI équivalente et le journal d'audit.

Le contrôle de disposition affiche **1 pane** par défaut : seul l'onglet sélectionné est affiché. Sélectionner **2 panes** active explicitement l'affichage scindé, présentant l'onglet sélectionné et une autre session ouverte. Chaque volet est libellé avec son nom d'onglet stable. L'espace de travail répartit l'espace disponible entre les deux sessions : côte à côte lorsque la zone de contenu fait au moins 960 px de large, et empilées sinon. Les deux volets restent à l'intérieur de la fenêtre. La fermeture jusqu'à un seul onglet réinitialise la disposition à un volet. L'historique de défilement défile à l'intérieur de chaque terminal, et le redimensionnement de la fenêtre ou de la barre latérale met à jour les dimensions du PTY distant. Les onglets restent connectés lors de la navigation dans la Console, y compris via le fil d'Ariane.

Chaque volet expose le mode d'entrée, la recherche et un menu **Terminal actions**. **READ** désactive la saisie clavier locale et le collage ; cela ne modifie pas les permissions du compte distant. La recherche s'ouvre avec la loupe ou **Ctrl/⌘ + Maj + F**. Utilisez **Entrée** pour l'occurrence suivante, **Maj + Entrée** pour l'occurrence précédente et **Échap** pour revenir au shell. Le menu d'actions propose la copie de sélection et des tailles de texte de 10 à 24 px, avec une réinitialisation à 14 px. Chaque onglet dispose de son propre bouton de fermeture. **Suppr** sur un onglet ayant le focus demande la même action. Une session en cours d'exécution nécessite une confirmation nommant sa cible, y compris lorsque son onglet est inactif. Une session déjà signalée comme fermée est supprimée localement sans autre confirmation ni appel RPC. Si le shell se termine pendant que la confirmation est ouverte, l'action en attente devient un nettoyage local de l'onglet. Fermer l'onglet actif sélectionne son voisin ; fermer le dernier onglet redonne le focus à **New SSH tab**. Les numéros d'onglets restent stables lorsqu'un autre onglet est supprimé.

## Retours de connexion et de fermeture {#connection-and-closure-feedback}

**New SSH tab** crée immédiatement un onglet en attente. Il nomme le nœud et l'identité SSH, affiche le temps d'attente écoulé et reste réactif pendant que le daemon ouvre le shell. Il n'y a ni pourcentage inventé ni étape de négociation factice. Passer à un autre onglet conserve cette sélection lorsque la nouvelle connexion aboutit. Les demandes d'ouverture en double sont bloquées jusqu'au retour de la tentative.

Une connexion rejetée affiche la raison dans son onglet et propose **Retry connection**. Un dépassement de délai de transport indique à la place **unconfirmed** : l'opération distante peut tout de même avoir eu lieu. Les shells non rattachés sont soumis au délai de déconnexion client du daemon ; une requête navigateur en échec ne constitue pas une preuve de fermeture. L'échec de découverte de nœud ou de politique dispose d'une nouvelle tentative distincte et ne laisse pas d'état de chargement permanent.

Les volets fermés conservent leur historique de défilement, leur motif de sortie et leur code de sortie lorsqu'ils sont disponibles. Après un échec de lecture/écriture, la saisie s'arrête immédiatement et la Console demande la fermeture. La session s'affiche comme **State unknown** jusqu'à ce que cette fermeture soit acquittée. Une fermeture manuelle en échec conserve l'onglet et la boîte de dialogue de confirmation, avec un motif visible et une option de nouvelle tentative. Une fermeture réussie supprime l'onglet. Le mode de saisie en lecture seule ne prend pas le pas sur une session fermée ou une connexion indisponible.

## Vérifier l'hôte avant la connexion {#verify-the-host-before-connecting}

1. Enregistrez un nœud avec son nom d'hôte SSH, son port, son utilisateur et son identifiant à l'aide des [commandes de nœud](./cli.md#nodes-infrastructure-machines).
2. Ouvrez **Workspace actions** (les points de suspension à côté du sélecteur de nœud), puis sélectionnez **Verify host key**. Le daemon observe la clé du serveur lors d'une négociation qui n'authentifie pas.
3. Comparez l'empreinte SHA256 avec une source fiable indépendante, telle que la console de provisionnement de l'hôte. Pour un hôte OpenSSH, un administrateur peut exécuter :

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Saisissez l'empreinte vérifiée pour enregistrer la confiance, puis sélectionnez **New SSH tab**.

Une empreinte observée ne constitue pas une preuve de l'identité de l'hôte. La vérification ne doit pas consister à copier une clé depuis la même connexion réseau non fiable. Le remplacement d'une clé épinglée utilise l'empreinte épinglée précédente comme condition de comparaison et d'échange (compare-and-swap) et ferme les sessions pour ce nœud. Un épinglage s'applique à l'hôte, au port et au nom d'utilisateur enregistrés ; modifier cette cible nécessite une nouvelle vérification.

La même empreinte enregistrée protège les commandes automatisées, les téléversements de fichiers et le tunnelage maillé. Pour une cible d'automatisation non épinglée, Xec peut utiliser une entrée `known_hosts` fiable existante sur le contrôleur. Les sessions interactives nécessitent un épinglage d'enregistrement vérifié. Une stack qui sélectionne un compte SSH ou un port différent doit fournir ses propres identifiants.

Lors du remplacement d'un hôte, d'un port SSH ou d'un compte enregistré, fournissez ou effacez explicitement ses identifiants dans la même mise à jour. Si l'enregistrement des nouveaux identifiants échoue, l'enregistrement de remplacement reste sans identifiants actifs. Relancez la mise à jour sur cet enregistrement et vérifiez son empreinte d'hôte avant utilisation. Une commande distante déjà distribuée peut encore se terminer après un changement de confiance.

Les clés épinglées sont stockées dans le magasin d'état SQLite du daemon. L'ouverture d'un terminal nécessite une correspondance exacte de l'épinglage avant l'authentification. La sonde de clé d'hôte et l'ouverture de terminal utilisent le cycle de vie borné de connexion et de demande de shell de Xec. Les pools d'adaptateurs SSH maintiennent séparées les différentes politiques de clé d'hôte et les préservent lors de la reconnexion.

## Flux de travail CLI équivalent {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Le sélecteur de nœud accepte un nom ou un identifiant enregistré. `Ctrl+]` ferme le terminal CLI et restaure les paramètres du terminal local. **Copy CLI command** dans la Console produit la même commande de nœud.

Le listage et la fermeture des terminaux sont limités à l'identité propriétaire de l'appelant. Les sessions CLI locales appartiennent à l'identité locale du daemon autorisée par le système d'exploitation ; les sessions navigateur appartiennent au compte humain et à sa session authentifiée spécifique. Une autre connexion navigateur, même pour le même compte, ne peut ni lire ni contrôler un terminal existant.

## Durée de vie et limites des sessions {#session-lifetime-and-limits}

| Paramètre | Valeur par défaut |
| --- | --- |
| Activé | `true` sur un nœud maître |
| Sessions actives sur l'ensemble du daemon | 32 |
| Sessions actives par propriétaire | 8 |
| Inactivité sans saisie | 15 minutes |
| Durée de vie absolue | 8 heures |
| Aucune lecture de sortie par le client | 90 secondes |
| Sortie serveur conservée par session | 256 KiB |
| Lecture de sortie maximale | 64 KiB |
| Saisie maximale par RPC | 8 KiB |
| Rétention des sessions fermées | 60 secondes |

Configurez la politique dans la configuration du daemon :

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

Les compteurs doivent être des entiers positifs ; les bornes supérieures prises en charge sont de 128 pour l'ensemble du daemon et de 32 par propriétaire. `enabled: false` désactive la création de terminaux. Compilez et redémarrez le daemon pour appliquer un nouveau code backend ou une configuration de démarrage ; une recompilation du frontend seule n'enregistre pas de nouveaux services RPC.

La sortie transite sous forme d'octets base64 avec un curseur d'octet absolu, préservant les frontières UTF-8 et les protocoles de terminal. Un lecteur lent reçoit un décompte explicite des octets abandonnés. `hasMore` permet au client de vider la sortie conservée après la fermeture d'un shell. L'entrée est séquencée et dédupliquée ; un échec d'écriture ambigu ferme la session au lieu de rejouer une commande.

La fermeture d'une session est idempotente après l'expiration de son état serveur conservé, de sorte qu'un ancien onglet peut toujours être supprimé. Cette opération requiert toujours les droits d'administrateur actuels. Une session active appartenant à une autre connexion reste inaccessible.

## Autorisation et audit {#authorization-and-audit}

SSH nécessite le rôle d'administrateur et une session humaine en cours, ou l'identité locale de socket Unix de confiance. Un `service_role` machine ne peut pas ouvrir de terminal interactif. Le daemon revérifie l'autorisation et la propriété à chaque méthode ; son balayage toutes les deux secondes ferme également les sessions révoquées, les cibles supprimées et les shells expirés.

La confiance d'hôte et l'ouverture de terminal exigent une écriture d'audit avant de continuer. L'audit enregistre l'identité de la cible, la propriété et les événements de cycle de vie. Il n'enregistre délibérément ni commandes, ni sortie de terminal, ni mots de passe, ni matériel de clé. Utilisez **Audit** ou `omnitron audit --resource terminal`. Un audit de durée de vie de session n'est pas une transcription de shell.

Utilisez HTTPS en dehors de loopback. xterm.js s'exécute sans ouverture automatique d'URL ni écriture dans le presse-papiers via OSC 52. Le collage multi-lignes ou contenant des caractères de contrôle nécessite une validation. **Read only** désactive la saisie pour ce volet ; il s'agit d'un contrôle local d'ergonomie et non d'une permission serveur distincte. Le shell distant conserve l'ensemble des droits système de l'utilisateur SSH enregistré.

## Ce qui est conservé {#what-persists}

Les onglets et leur sortie survivent à la navigation à l'intérieur de la Console actuelle. Ils ne survivent pas à un rechargement du navigateur ni à un redémarrage du daemon. La fermeture du navigateur met fin à la session après le délai d'expiration de déconnexion. Aucune commande n'est rejouée automatiquement et aucun shell n'est rattaché automatiquement. Utilisez un multiplexeur de terminal distant lorsque la charge de travail elle-même doit survivre à une connexion.

Cet espace de travail fournit des shells PTY interactifs. Le transfert de fichiers, la configuration de serveur rebond (jump-host), le transfert d'agent SSH, les sessions partagées et l'enregistrement durable des sessions ne sont pas exposés ici. Ils nécessitent une conception distincte des permissions et du cycle de vie avant d'être ajoutés.

Voir [accès à la Console](./access.md), [recommandations de sécurité xterm](https://xtermjs.org/docs/guides/security/) et [inspection des empreintes OpenSSH](https://man.openbsd.org/ssh-keygen.1).
