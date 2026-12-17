const Project = require('../models/Project');
const Property = require('../models/Property');
const Advertisement = require('../models/Advertisement');

exports.getHomeAds = async (req, res) => {
  try {
    const { pincode } = req.query;
    const now = new Date();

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

    
    const rawProjectAds = await Advertisement.find({
      ...baseFilter,
      project: { $exists: true, $ne: null }
    }).populate('project', 'title location photos');

    
    const allProjectAds = rawProjectAds.filter(ad => ad.project !== null);

    const upcomingProjects = allProjectAds.filter(ad => 
      ad.adType === 'upcoming_project' || 
      ad.project?.title?.toLowerCase().includes('luxmi')
    );

    const heroBannerAds = allProjectAds.filter(ad => 
      ad.adType !== 'upcoming_project' && 
      !ad.project?.title?.toLowerCase().includes('luxmi')
    );

    // 3 & 4. PROPERTY ADS (SELL & RENT)
    const rawPropertyAds = await Advertisement.find({
      ...baseFilter,
      adType: { $in: ['sell_property', 'rent_property'] },
      property: { $exists: true, $ne: null }
    }).populate('property', 'title location photos listingPurpose deletedAt isActive');

    
    const allPropertyAds = rawPropertyAds.filter(
      ad => ad.property !== null && !ad.property.deletedAt && ad.property.isActive !== false
    );

    const sellAds = allPropertyAds.filter(
      ad => ad.adType === 'sell_property' && ad.property?.listingPurpose !== 'rent'
    );

    const rentAds = allPropertyAds.filter(
      ad => ad.adType === 'rent_property' || ad.property?.listingPurpose === 'rent'
    );

    const formatData = (arr) => arr.map(ad => ({
      _id: ad._id,
      image: ad.image || ad.project?.photos?.[0] || ad.property?.photos?.[0] || 'https://via.placeholder.com/400',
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
      location: location || project.location || {},
      pinCodes: pincodes,
      image: project.photos?.[0] || 'https://via.placeholder.com/400',
      link: `/project/${projectId}`,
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

// Ad Edit karne ke liye (Owner apne Ad ke pinCodes aur image update kar sake)
exports.updateAd = async (req, res) => {
  try {
    const { id } = req.params;
    const { pinCodes, image } = req.body;

    const ad = await Advertisement.findById(id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found' });
    }

    // Check karein ki Ad isi user ka hai
    if (ad.colonizer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You are not allowed to edit this ad' });
    }

    if (Array.isArray(pinCodes)) {
      if (pinCodes.length > 11) {
        return res.status(400).json({ success: false, message: 'Maximum 11 pincodes allowed (1 registered + 10 extra)' });
      }
      ad.pinCodes = pinCodes.map((p) => String(p).trim()).filter(Boolean);
    }

    if (image && typeof image === 'string' && image.trim()) {
      ad.image = image.trim();
    }

    await ad.save();
    res.status(200).json({ success: true, message: 'Advertisement updated successfully', data: ad });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};