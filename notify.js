import log4js from 'ep_etherpad-lite/node_modules/log4js'
import settings from 'ep_etherpad-lite/node/utils/Settings';
import storage from 'ep_mypads/storage.js'
import { buildServiceEvent, sendServiceEvent } from 'ep_etherpad-lite/node/utils/notification'

const logger = log4js.getLogger('ep_delete_after_delay')

// Helper: récupère les emails des admins d'un pad (pad -> group -> group.admins -> users)
function getAdminsEmailsForPad(padId) {
  const PPREFIX = storage.DBPREFIX.PAD
  const GPREFIX = storage.DBPREFIX.GROUP
  const UPREFIX = storage.DBPREFIX.USER

  let emails = []

  storage.db.get(PPREFIX + padId, (err, pad) => {
    if (err || !pad || !pad.group) {
      logger.error(`Error while fetching admins emails for pad ${pad.id}: ${err}`)
      return undefined
    }

    storage.db.get(GPREFIX + pad.group, (err, group) => {
      if (err || !group) {
        logger.error(`Error while fetching admins emails for pad ${pad.id} and ${group.id}: ${err}`)
        return undefined
      }

      const adminUids = group.admins || []
      if (adminUids.length === 0) {
        logger.error(`No admins emails found`)
        return { emails, group: undefined };
      }

      adminUids.forEach((uid) => {
        storage.db.get(UPREFIX + uid, (err, user) => {
          if (!err && user && user.email)
            emails.push(user.email)
        }
        )
      })
    })
  })

  return {
    emails,
    group: pad.group
  }
}

function notify(
  pad,
  currentTime,
  timestamp,
  delay
) {
  const { expire, message } = settings.ep_delete_after_delay.alert
  expire = expire ?? 864_000
  message = message ?? 'Votre pad va expirer dans moins de 10 jours. Pour le garder, accédez-y et modifiez-le'
  const padDate = currentTime - timestamp
  const alertDate = (delay - expire) * 1_000

  if (padDate > alertDate && padDate <= alertDate) {
    logger.info(`pad ${pad.id} will expire in less than ${864_000 / (26 * 60 * 60)} days`)

    const adminsEmails = getAdminsEmailsForPad(pad.id)
    if (adminsEmails === undefined)
      return

    const { emails, group } = adminsEmails
    emails.forEach((email) => {
      sendServiceEvent(buildServiceEvent(
        'Expiration imminente',
        message,
        `mypads/?/mypads/group/${group}/pad/view/${pad.id}`,
        email,
      ))
    })
  }
}

export {
  notify
}
