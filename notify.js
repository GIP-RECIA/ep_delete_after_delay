import log4js from 'ep_etherpad-lite/node_modules/log4js'
import settings from 'ep_etherpad-lite/node/utils/Settings'
import storage from 'ep_mypads/storage.js'
import { buildServiceEvent, sendServiceEvent } from 'ep_etherpad-lite/node/utils/notification'

const logger = log4js.getLogger('ep_delete_after_delay')

const debug = false

const PPREFIX = storage.DBPREFIX.PAD
const GPREFIX = storage.DBPREFIX.GROUP
const UPREFIX = storage.DBPREFIX.USER

async function getPad(padId) {
  try {
    const pad = await storage.db.get(PPREFIX + padId)
    if (debug)
      logger.info('getPad', pad)

    return pad
  } catch (err) {
    logger.error(`Error while fetching pad ${padId}: ${err}`)
    return undefined
  }
}

async function getGroup(groupId) {
  try {
    const group = await storage.db.get(GPREFIX + groupId)
    if (debug)
      logger.info('getGroup', group)

    return group
  } catch (err) {
    logger.error(`Error while fetching group ${groupId}: ${err}`)
    return undefined
  }
}

async function getUser(userId) {
  try {
    const user = await storage.db.get(UPREFIX + userId)
    if (debug)
      logger.info('getUser', user)

    return user
  } catch (err) {
    logger.error(`Error while fetching user ${userId}: ${err}`)
    return undefined
  }
}

async function notify(
  pad,
  currentTime,
  timestamp,
  delay
) {
  let { expire, title, message, link } = settings.ep_delete_after_delay.alert
  expire = expire ?? 864_000
  title = title ?? 'Expiration imminente'
  message = message ?? 'Votre pad va expirer dans moins de 10 jours. Pour le garder, accédez-y et modifiez-le'
  const padDate = currentTime - timestamp
  const alertDate = (delay - expire) * 1_000
  if (debug) {
    logger.info({
      pad,
      currentTime,
      timestamp,
      delay,
      expire,
      message,
      between: {
        padDate,
        alertDate,
        padDateSupAlertDate: padDate > alertDate,
        padDateInfEqAlertDate: padDate <= alertDate,
        result: padDate > alertDate && padDate <= alertDate
      }
    })
  }

  if (padDate > alertDate && padDate <= alertDate) {
    logger.info(`pad ${pad.id} will expire in less than ${expire / (26 * 60 * 60)} days`)

    const { group } = await getPad(pad.id)
    link = link ?? `mypads/?/mypads/group/${group}/pad/view/${pad.id}`
    const { admins } = await getGroup(group)
    admins.forEach(async (user) => {
      const { email } = await getUser(user)

      if (email) {
        sendServiceEvent(buildServiceEvent(
          title,
          message,
          link,
          link,
          email,
        ))
      }
    })
  }
}

export {
  notify
}
