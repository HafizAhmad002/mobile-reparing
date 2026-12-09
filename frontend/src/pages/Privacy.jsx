import LegalPage from '../components/LegalPage'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

export default function Privacy() {
  useSettings() // the email address is set in Admin → Settings
  const contact = SITE.email || 'the contact details on our Contact page'
  return (
    <LegalPage
      title="Privacy Policy"
      description="What FixZeno keeps about you when you book a repair or buy an accessory, why, and how to have it removed."
      intro="We keep only what we need to repair your device and bring it to you. We never sell your details."
      sections={[
        ['What we keep', 'Your name, phone number, address and postcode, your email, the device and fault you tell us about, any photos or videos you add, and the messages between you and us.'],
        ['Why we keep it', 'To book and carry out your repair or delivery, to contact you about it, to give you the warranty, and to keep our own accounts as the law requires.'],
        ['Who sees it', 'Only the technician and the person who runs the business. Your address and postcode are used to plan the visit and the route. We use services that host the website and its data and look up addresses and map positions. They only handle your details to provide that service for us.'],
        ['Reviews', 'If you leave a review after your repair, your first name, your device, the stars and your words are shown on this website. You can ask us to remove it.'],
        ['How long', 'We keep orders and receipts for as long as we need them for the warranty and our accounts. Photos, videos and messages can be removed earlier if you ask.'],
        ['Cookies and storage on your device', 'Two cookies remember your cart and your favourite items for up to six months. They hold only product codes and quantities. This device also keeps the orders you made on it, so you can track them. Nothing is used for advertising.'],
        ['Your rights', `You can ask to see what we hold about you, have it corrected, or have it deleted. Contact us using ${contact} and we will answer within one month. If you are unhappy, you can complain to the Information Commissioner’s Office (ico.org.uk).`],
      ]}
    />
  )
}
