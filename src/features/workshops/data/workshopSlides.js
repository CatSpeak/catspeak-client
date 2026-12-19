import workshop1 from "@/shared/assets/images/workshops/zh/workshop1.jpg";
import workshop2 from "@/shared/assets/images/workshops/zh/workshop2.jpg";
import workshop3 from "@/shared/assets/images/workshops/zh/workshop3.png";
import workshopen1 from "@/shared/assets/images/workshops/en/workshop1.png";
import communityMeetingImg from "@/shared/assets/images/workshops/community-meeting.jpg";

/**
 * Utility to get the workshop slides data.
 * @param {Object} t - Translation object from i18n context
 * @param {string} lang - Selected community language
 * @param {Array} propSlides - Additional slides passed as props
 * @returns {Array} Combined slides array
 */
export const getWorkshopSlides = (t, lang, propSlides = []) => {
  const communityMeeting = t.workshops.communityMeeting || {};

  const communityMeetingSlide = {
    id: "community-meeting",
    title: communityMeeting.title,
    subtext: communityMeeting.subtitle,
    cta: communityMeeting.registerCta,
    image: communityMeetingImg,
    modal: "communityMeeting",
  };

  if (lang === "en") {
    return [
      communityMeetingSlide,
      {
        title: t.workshops.englishWorkshop?.title,
        subtext: t.workshops.englishWorkshop?.introText1,
        cta: t.workshops.englishWorkshop?.cta,
        image: workshopen1,
        modal: "english",
        isCompactHeight: true,
      },
      ...propSlides,
    ];
  }

  if (lang === "zh") {
    return [
      communityMeetingSlide,
      {
        title: t.workshops.hskWorkshop?.title,
        subtext: t.workshops.hskWorkshop
          ? `${t.workshops.hskWorkshop.introText1} ${t.workshops.hskWorkshop.introText2}`
          : "",
        cta: t.workshops.hskWorkshop?.cta,
        image: workshop2,
        modal: "hsk",
      },
      {
        title: t.workshops.chinaWorkshop?.title,
        subtext: t.workshops.chinaWorkshop
          ? `${t.workshops.chinaWorkshop.introText} ${t.workshops.chinaWorkshop.introHighlight} ${t.workshops.chinaWorkshop.introClosing}`
          : "",
        cta: t.workshops.chinaWorkshop?.cta,
        image: workshop1,
        modal: "china",
      },
      {
        title: t.workshops.scholarshipWorkshop?.title,
        subtext: t.workshops.scholarshipWorkshop
          ? t.workshops.scholarshipWorkshop.introText
          : "",
        cta: t.workshops.scholarshipWorkshop?.cta,
        image: workshop3,
        modal: "scholarship",
        isCompactHeight: true,
      },
      ...propSlides,
    ];
  }

  return [communityMeetingSlide, ...propSlides];
};
