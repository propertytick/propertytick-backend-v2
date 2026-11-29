const Project = require('../models/Project');
const Property = require('../models/Property');
const Advertisement = require('../models/Advertisement');

exports.getHomeAds = async (req, res) => {
  try {
    const { pincode } = req.query;
    const now = new Date();

    // ✅ Base Filter (Sabhi ads ke liye common)
    const baseFilter = {
      status: 'active',
      isActive: true,
      $or: [
        { startDate: { $exists: false } },
        { startDate: null },
        { startDate: { $lte: now } }
      ],
      $and: [
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gte: now } }
          ]
        }
      ]
    };

    if (pincode) {
      baseFilter.pinCodes = { $in: [pincode] };
    }

    // 🔥 Yahan Logic Fix Kiya Hai 🔥

    // 1. UPAR WALA BANNER (PROJECTS)
    // MKK Elclave aur Mannu Heights ko upar bhejne ke liye filter.
    // Humne adType ka use nahi kiya, bas check kiya ki 'project' exist karta hai ya nahi.
    const heroBannerAds = await Advertisement.find({ 
      ...baseFilter, 
      project: { $exists: true, $ne: null },
      // Agar aapke paas koi 'luxmi' naam ka project upar nahi aana chahiye, toh yeh line rakhein
      'project.title': { $not: /luxmi/i } 
    }).populate('project', 'title location.city location.landmark photos');

    // 2. NICHE WALA SECTION (UPCOMING PROJECTS)
    // Sirf Luxmi Farm House niche aaye, iske liye filter.
    // Yahan hum check kar rahe hain ki project title mein 'luxmi' hai ya nahi.
    const upcomingProjects = await Advertisement.find({ 
      ...baseFilter, 
      project: { $exists: true, $ne: null },
      'project.title': { $regex: /luxmi/i } 
    }).populate('project', 'title location.city location.landmark photos');

    // 3. SELL ADS
    const sellAds = await Advertisement.find({ 
      ...baseFilter, 
      adType: 'sell_property' 
    }).populate('property', 'title location photos');

    // 4. RENT ADS
    const rentAds = await Advertisement.find({ 
      ...baseFilter, 
      adType: 'rent_property' 
    }).populate('property', 'title location photos');

    const formatData = (arr) => arr.map(ad => ({
      _id: ad._id,
      image: ad.image || ad.project?.photos?.[0] || 'https://via.placeholder.com/400',
      title: ad.project?.title || ad.property?.title || 'Advertisement',
      project: ad.project,
      property: ad.property,
      discountText: ad.discountText,
    }));

    res.status(200).json({
      success: true,
      data: {
        heroBannerAds: formatData(heroBannerAds),
        upcomingProjects: formatData(upcomingProjects),
        sellAds: formatData(sellAds),
        rentAds: formatData(rentAds),
      }
    });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};



exports.markProjectAsPending = async (req, res) => {
  try {
    const { projectId } = req.body;

    
    const project = await Project.findByIdAndUpdate(
      projectId,
      { status: 'pending' }, 
      { new: true }
    );

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

   
   const ad = await Advertisement.create({
  adType: 'upcoming_project',
  colonizer: req.user._id, 
  project: projectId,      
  location: project.location || {}, 
  pinCodes: project.pincodes || [], 
  image: project.photos?.[0] || 'https://via.placeholder.com/400', 
  link: `/project/${projectId}`, 
  status: 'pending',       
  isActive: false,
});

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    console.error("Mark Pending Error:", err); 
    res.status(500).json({ success: false, message: err.message });
  }
};



exports.createUpcomingProjectAd = async (req, res) => {
  try {
    const { projectId, pincodes, location } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    
    const ad = await Advertisement.create({
      adType: 'upcoming_project',
      colonizer: req.user._id,
      project: projectId,
      location: location,
      pinCodes: pincodes,
      image: project.photos?.[0] || '',
      status: 'pending', 
      isActive: false,
    });

   
    await Project.findByIdAndUpdate(projectId, {
      status: 'pending', 
    });

    res.status(200).json({ success: true, data: ad });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};